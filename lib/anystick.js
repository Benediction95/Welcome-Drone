// src/dji.ts
const START = 85;
const SMALLEST = 13;
function table(polynomial) {
	return Array.from({ length: 256 }, (_, index) => {
		let value = index;
		for (let bit = 0; bit < 8; bit++) value = value & 1 ? value >> 1 ^ polynomial : value >> 1;
		return value;
	});
}
const CRC8 = table(140);
const CRC16 = table(33800);
const crc8 = (bytes, length) => {
	let crc = 119;
	for (let index = 0; index < length; index++) crc = CRC8[crc ^ bytes[index]];
	return crc;
};
const crc16 = (bytes, length) => {
	let crc = 13970;
	for (let index = 0; index < length; index++) crc = crc >> 8 ^ CRC16[(crc ^ bytes[index]) & 255];
	return crc;
};
function frame(sender, receiver, type, set, command, payload = [], sequence = 13547) {
	const length = SMALLEST + payload.length;
	const bytes = [
		START,
		length & 255,
		length >> 8 | 4
	];
	bytes.push(crc8(bytes, 3), sender, receiver, sequence & 255, sequence >>> 8 & 255, type, set, command, ...payload);
	const crc = crc16(bytes, bytes.length);
	return new Uint8Array([
		...bytes,
		crc & 255,
		crc >> 8
	]);
}
frame(10, 6, 64, 6, 1);
var FrameDecoder = class {
	#buffer = [];
	badChecksums = 0;
	push(bytes) {
		for (const byte of bytes) this.#buffer.push(byte);
		const frames = [];
		for (;;) {
			const start = this.#buffer.indexOf(START);
			if (start < 0) {
				this.#buffer = [];
				return frames;
			}
			this.#buffer.splice(0, start);
			if (this.#buffer.length < 4) return frames;
			const length = (this.#buffer[1] | this.#buffer[2] << 8) & 1023;
			if (crc8(this.#buffer, 3) !== this.#buffer[3] || length < SMALLEST) {
				this.#buffer.shift();
				continue;
			}
			if (this.#buffer.length < length) return frames;
			if (crc16(this.#buffer, length - 2) === (this.#buffer[length - 2] | this.#buffer[length - 1] << 8)) frames.push(new Uint8Array(this.#buffer.splice(0, length)));
			else {
				this.badChecksums++;
				this.#buffer.shift();
			}
		}
	}
};
const reply = (bytes) => bytes[8] >= 128 && bytes[9] === 6;
function scaledInput(raw) {
	return {
		axes: raw.map((v) => Math.min(1, Math.max(-1, (v - 1024) / 660))),
		buttons: []
	};
}
function plausible(raw) {
	return raw.every((v) => v > 0 && v < 2048);
}
function serialInput(bytes) {
	if (bytes.length < 29 || bytes[9] !== 6 || bytes[10] !== 1) return null;
	const first = bytes.length === 32 ? 12 : 13;
	const raw = [
		0,
		3,
		6,
		9,
		12
	].map((offset) => bytes[first + offset] | bytes[first + offset + 1] << 8);
	return plausible(raw) ? scaledInput(raw) : null;
}
function serialControls(bytes) {
	if (bytes.length !== 58 || bytes[9] !== 6 || bytes[10] !== 39) return null;
	const mode = bytes[28] >> 4 & 3, code = bytes[29];
	if (mode === 3) return null;
	return {
		mode: mode - 1,
		buttons: [
			(code & 96) === 96,
			code & 4,
			code & 129,
			code & 2
		].map((pressed) => pressed ? 1 : 0)
	};
}
function hidInput(data) {
	if (data.byteLength !== 13) return null;
	return {
		axes: [
			3,
			5,
			7,
			9,
			11
		].map((offset) => Math.min(1, Math.max(-1, data.getInt16(offset, true) / 660))),
		buttons: Array.from({ length: 24 }, (_, index) => data.getUint8(index >> 3) >> (index & 7) & 1)
	};
}
// src/screen-protocol.ts
const channels = [
	"rightX",
	"rightY",
	"leftY",
	"leftX",
	"leftDial",
	"rightDial"
];
const uncalibrated = [
	410,
	2048,
	3686
];
const word = (bytes, i) => bytes[i] | bytes[i + 1] << 8;
function request(sequence, command) {
	return frame(10, 6, 64, 6, command, [], sequence);
}
const readSticks = (sequence) => request(sequence, 1);
const readCalibration = (sequence) => request(sequence, 56);
const readCounts = (sequence) => request(sequence, 245);
var RC2Decoder = class {
	#decoder = new FrameDecoder();
	get badChecksums() {
		return this.#decoder.badChecksums;
	}
	rejected = 0;
	seenRC331 = false;
	push(chunk) {
		const frames = [];
		for (const f of this.#decoder.push(chunk)) {
			const length = f.length;
			const frame = {
				type: [
					length,
					f[9],
					f[10]
				].join("/"),
				sequence: word(f, 6)
			};
			frames.push(frame);
			if (length === 77 && f[9] === 0 && (f[10] === 129 || f[10] === 130) && String.fromCharCode(...f.subarray(11, 16)) === "rc331") this.seenRC331 = true;
			if (!reply(f)) continue;
			if (f[10] === 56 && length >= 50) {
				const triples = channels.map((_, j) => [
					12,
					14,
					16
				].map((k) => word(f, k + j * 6)));
				const valid = triples.map(([lo, mid, hi]) => lo < mid && mid < hi && hi <= 4095);
				if (valid.includes(true)) frame.calibration = triples.map((triple, j) => valid[j] ? triple : uncalibrated);
				else this.rejected++;
			}
			if (f[10] === 245 && length >= 26) {
				const counts = channels.map((_, j) => word(f, 12 + j * 2));
				if (counts.every((v) => v <= 4095)) frame.counts = counts;
				else this.rejected++;
			}
			if (f[10] !== 1) continue;
			if (length < 32 || channels.some((_, j) => f[14 + 3 * j] !== j + 1)) {
				this.rejected++;
				continue;
			}
			const raw = channels.map((_, j) => word(f, 12 + 3 * j));
			if (!plausible(raw)) {
				this.rejected++;
				continue;
			}
			frame.raw = raw;
		}
		return frames;
	}
};
function calibratedInput(counts, calibration = []) {
	return {
		axes: counts.map((v, i) => {
			const [low, center, high] = calibration[i] ?? uncalibrated;
			const position = (v - center) / (v < center ? center - low : high - center);
			return Math.max(-1, Math.min(1, position)) * (i === 2 || i === 3 ? -1 : 1);
		}),
		buttons: []
	};
}
// src/errors.ts
var ControllerError = class extends Error {
	constructor(name, message, cause) {
		super(message, { cause });
		this.name = name;
	}
};
const noAnswer = () => new ControllerError("NoAnswerError", "No valid stick response");
const disconnected = () => new ControllerError("DisconnectedError", "The controller disconnected");
function failure(error, stage) {
	if (error instanceof ControllerError) return error;
	const name = error?.name;
	if (stage === "picker" && (name === "NotFoundError" || name === "AbortError")) return new ControllerError("CancelledError", "No controller selected", error);
	if (name === "NotAllowedError" || name === "SecurityError" || stage === "picker") return new ControllerError("PermissionError", "Check site and system permissions", error);
	if (name === "NotFoundError" || name === "DisconnectedError" || stage === "transfer" && name === "NetworkError") return new ControllerError("DisconnectedError", "The controller disconnected", error);
	if (name === "InvalidStateError" || name === "BusyError" || stage === "claim" && name === "NetworkError") return new ControllerError("BusyError", "Close other tabs and controller apps, then check the driver", error);
	if (stage === "transfer") return new ControllerError("NoAnswerError", "Controller transfer failed", error);
	return new ControllerError("DriverError", "Check the interface driver and close other controller apps", error);
}
async function pick(choose) {
	try {
		return await choose();
	} catch (error) {
		throw failure(error, "picker");
	}
}
// src/poll.ts
const sequences = /* @__PURE__ */ new WeakMap();
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const sequenceOf = (bytes) => bytes[6] | bytes[7] << 8;
async function whenFree(open, signal) {
	for (let tries = 0;; tries++) try {
		return await open();
	} catch (error) {
		if (tries === 3 || error?.name !== "NetworkError") throw error;
		await delay(250);
		if (signal.aborted) throw error;
	}
}
async function pollRemote(link, signal, sample, stale, limit) {
	const late = /* @__PURE__ */ new Set();
	let pending;
	let retry = link.retry;
	let deadline = 0;
	let answered = false;
	let stopped = false;
	let wake = () => {};
	let stop;
	const cancelled = new Promise((resolve) => {
		stop = () => {
			stopped = true;
			wake();
			resolve();
		};
	});
	const next = () => {
		const sequence = sequences.get(link.device) ?? 13547;
		sequences.set(link.device, sequence + 1 & 65535);
		return sequence;
	};
	const wait = (ms) => new Promise((resolve) => {
		const timer = setTimeout(resolve, ms);
		wake = () => {
			clearTimeout(timer);
			resolve();
		};
	});
	let silence;
	let timeout;
	const watch = () => {
		const armed = performance.now();
		clearTimeout(timeout);
		timeout = setTimeout(() => {
			if (performance.now() - armed > limit + 500) watch();
			else stop();
		}, limit);
	};
	watch();
	signal.addEventListener("abort", stop, { once: true });
	const send = async () => {
		while (!stopped) {
			const now = performance.now();
			if (pending !== void 0) {
				if (now < deadline) {
					await wait(deadline - now);
					continue;
				}
				late.add(pending);
				if (answered) retry = Math.min(250, retry * 2);
			}
			const frames = link.request(next);
			pending = sequenceOf(frames[frames.length - 1]);
			late.delete(pending);
			deadline = now + retry;
			for (const bytes of frames) await link.write(bytes);
		}
	};
	const receive = async () => {
		while (!stopped) {
			const chunk = await link.read();
			if (stopped) return;
			if (!chunk?.length) {
				await delay(10);
				continue;
			}
			for (const { sequence, input } of link.accept(chunk)) {
				if (link.echo && (sequence !== pending || performance.now() >= deadline)) continue;
				if (!late.delete(sequence)) pending = void 0;
				if (!input || stopped) continue;
				answered = true;
				clearTimeout(silence);
				silence = setTimeout(stale, 500);
				watch();
				sample(input);
			}
			if (pending === void 0) wake();
		}
	};
	try {
		if (signal.aborted) return;
		await Promise.race([
			send(),
			receive(),
			cancelled
		]);
		if (!signal.aborted) throw noAnswer();
	} catch (error) {
		if (!signal.aborted) throw failure(error, "transfer");
	} finally {
		stop();
		signal.removeEventListener("abort", stop);
		clearTimeout(silence);
		clearTimeout(timeout);
	}
}
// src/screen.ts
const ports = [{
	productId: 4129,
	number: 0,
	output: 1,
	input: 1
}, {
	productId: 4131,
	number: 1,
	output: 2,
	input: 3
}];
const screenFilters = ports.map(({ productId }) => ({
	vendorId: 11427,
	productId,
	classCode: 255,
	subclassCode: 67
}));
function screenPort(device) {
	if (/virtual joystick/i.test(device.productName ?? "")) return;
	return ports.find((port) => device.vendorId === 11427 && port.productId === device.productId);
}
function matches$1(interfaces, port) {
	const alt = interfaces.find((p) => p.interfaceNumber === port.number)?.alternate;
	if (alt?.interfaceClass !== 255 || alt.interfaceSubclass !== 67) return false;
	const bulk = (direction, id) => alt.endpoints.some((e) => e.direction === direction && e.type === "bulk" && e.endpointNumber === id);
	return bulk("in", port.input) && bulk("out", port.output);
}
async function connectScreen(device, signal, sample, stale = () => {}) {
	const port = screenPort(device);
	if (!port) throw noAnswer();
	if (device.opened) throw new ControllerError("BusyError", "The USB device is already open");
	const original = device.productId === 4131;
	const decoder = new RC2Decoder();
	let calibration;
	let opened = false;
	let stage = "open";
	try {
		if (signal.aborted) return;
		await whenFree(() => device.open(), signal);
		opened = true;
		if (signal.aborted) return;
		if (!device.configuration) {
			if (!isScreen(device)) throw noAnswer();
			await device.selectConfiguration(device.configurations[0].configurationValue);
		}
		if (signal.aborted) return;
		if (!device.configuration || !matches$1(device.configuration.interfaces, port)) throw noAnswer();
		stage = "claim";
		await whenFree(() => device.claimInterface(port.number), signal);
		if (signal.aborted) return;
		let stalled = false;
		const started = performance.now();
		await pollRemote({
			device,
			retry: original ? 50 : 250,
			echo: !original,
			async write(bytes) {
				let sent = await device.transferOut(port.output, bytes);
				if (sent.status === "stall") {
					await device.clearHalt("out", port.output);
					if (signal.aborted || !device.opened) return;
					sent = await device.transferOut(port.output, bytes);
				}
				if (sent.status !== "ok" || sent.bytesWritten !== bytes.length) throw noAnswer();
			},
			async read() {
				const { status, data } = await device.transferIn(port.input, 512);
				if (status === "stall" && !stalled) {
					stalled = true;
					await device.clearHalt("in", port.input);
					return;
				}
				if (status !== "ok") throw noAnswer();
				stalled = false;
				if (data) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
			},
			request(next) {
				if (!original) return [readSticks(next())];
				return [calibration || performance.now() - started >= 500 ? readCounts(next()) : readCalibration(next())];
			},
			accept(chunk) {
				return decoder.push(chunk).flatMap(({ sequence, raw, counts, calibration: found }) => {
					if (!original) return raw ? {
						sequence,
						input: scaledInput(raw)
					} : [];
					if (found) {
						calibration = found;
						return { sequence };
					}
					return counts ? {
						sequence,
						input: calibratedInput(counts, calibration)
					} : [];
				});
			}
		}, signal, sample, stale, 5e3);
	} catch (error) {
		if (!signal.aborted) throw failure(error, stage);
	} finally {
		if (opened) await device.close().catch(() => {});
	}
}
function isScreen(device) {
	const port = screenPort(device);
	if (!port) return false;
	const config = device.configuration ?? (device.configurations?.length === 1 ? device.configurations[0] : null);
	return !!config?.interfaces && matches$1(config.interfaces, port);
}
// src/serial.ts
const serialFilter = {
	usbVendorId: 11427,
	usbProductId: 4128
};
function serialPort(port) {
	const { usbVendorId, usbProductId } = port.getInfo();
	return usbVendorId === serialFilter.usbVendorId && usbProductId === serialFilter.usbProductId;
}
async function connectSerial(port, signal, sample, stale, silentSibling = () => false) {
	if (!serialPort(port)) throw noAnswer();
	if (signal.aborted) return;
	try {
		await whenFree(() => port.open({ baudRate: 115200 }), signal);
	} catch (error) {
		throw failure(error, "open");
	}
	let writer;
	let reader;
	try {
		if (signal.aborted) return;
		if (!port.writable || !port.readable) throw disconnected();
		writer = port.writable.getWriter();
		reader = port.readable.getReader();
		const decoder = new FrameDecoder();
		const started = performance.now();
		let controls = null;
		let buttonsAt = -1e400;
		let nextButtons = 0;
		let enabled = -1e400;
		let heard;
		await pollRemote({
			device: port,
			retry: 50,
			write: (bytes) => writer.write(bytes),
			async read() {
				const { value, done } = await reader.read();
				if (done) throw disconnected();
				return value;
			},
			request(next) {
				const now = performance.now();
				if (heard === void 0 && now - started >= 250 && silentSibling()) throw noAnswer();
				const frames = [];
				if (now - Math.max(enabled, heard ?? enabled) >= 1e3) {
					enabled = now;
					frames.push(frame(10, 6, 64, 6, 36, [1], next()));
				}
				if (heard !== void 0 && now >= nextButtons) {
					nextButtons = now + 1e3;
					frames.push(frame(10, 6, 64, 6, 39, [], next()));
				}
				frames.push(frame(10, 6, 64, 6, 1, [], next()));
				return frames;
			},
			accept(chunk) {
				const replies = [];
				for (const bytes of decoder.push(chunk)) {
					const now = performance.now();
					const found = serialControls(bytes);
					if (found) {
						controls = found;
						buttonsAt = now;
						nextButtons = now + 40;
					}
					const input = serialInput(bytes);
					if (!input) continue;
					heard = now;
					if (controls && now - buttonsAt < 150) {
						input.axes.push(controls.mode);
						input.buttons = controls.buttons;
					}
					replies.push({
						sequence: sequenceOf(bytes),
						input
					});
				}
				return replies;
			}
		}, signal, sample, stale, 3e3);
	} finally {
		reader?.cancel().catch(() => {});
		writer?.abort().catch(() => {});
		reader?.releaseLock();
		writer?.releaseLock();
		await port.close().catch(() => {});
	}
}
// src/hid.ts
function joystick(collection) {
	return collection.usagePage === 1 && (collection.usage === 4 || collection.usage === 5);
}
function describe(collections) {
	const reports = /* @__PURE__ */ new Map();
	function visit(collection) {
		for (const { reportId, items } of collection.inputReports ?? []) {
			if (reports.has(reportId)) continue;
			reports.set(reportId, {
				reportId,
				items: items.map((item) => ({
					reportSize: item.reportSize,
					reportCount: item.reportCount,
					logicalMinimum: item.logicalMinimum,
					logicalMaximum: item.logicalMaximum,
					usages: item.usages,
					usageMinimum: item.usageMinimum,
					usageMaximum: item.usageMaximum,
					isConstant: item.isConstant,
					isArray: item.isArray,
					hasNull: item.hasNull
				}))
			});
		}
		collection.children?.forEach(visit);
	}
	collections.forEach(visit);
	return [...reports.values()];
}
function bits(data, offset, size, signed) {
	let value = 0;
	for (let read = 0; read < size;) {
		const shift = offset % 8;
		const width = Math.min(8 - shift, size - read);
		value += (data.getUint8(offset >> 3) >> shift & (1 << width) - 1) * 2 ** read;
		offset += width;
		read += width;
	}
	return signed && value >= 2 ** (size - 1) ? value - 2 ** size : value;
}
function reader(reports, flight = false) {
	const axes = [];
	const buttons = [];
	const decoders = /* @__PURE__ */ new Map();
	for (const { reportId, items } of reports) {
		let offset = 0;
		const fields = [];
		for (const item of items) {
			const { reportSize: size, reportCount: count, logicalMinimum: low } = item;
			const high = low < 0 ? item.logicalMaximum : item.logicalMaximum >>> 0;
			const start = offset;
			offset += size * count;
			if (item.isConstant || size < 1 || size > 32 || count > 4096) continue;
			const usageAt = (i) => item.usages?.length ? item.usages[Math.min(i, item.usages.length - 1)] : Math.min((item.usageMinimum ?? 0) + i, item.usageMaximum ?? 0);
			const value = (data, i) => bits(data, start + size * i, size, low < 0);
			if (item.isArray) {
				if (usageAt(0) >>> 16 !== 9) continue;
				const base = buttons.length;
				const length = item.usages?.length || (item.usageMaximum ?? 0) - (item.usageMinimum ?? 0) + 1;
				if (length < 1 || length > 4096) continue;
				buttons.push(...Array(length).fill(0));
				fields.push((data) => {
					buttons.fill(0, base, base + length);
					for (let i = 0; i < count; i++) {
						const index = value(data, i) - low;
						if (index >= 0 && index < length && usageAt(index) & 65535) buttons[base + index] = 1;
					}
				});
				continue;
			}
			for (let i = 0; i < count; i++) {
				const usage = usageAt(i);
				const page = usage >>> 16;
				const id = usage & 65535;
				const scaled = (data) => Math.max(0, Math.min(1, (value(data, i) - low) / (high - low || 1)));
				if (flight && page === 2 && [
					179,
					180,
					183,
					188,
					189,
					190,
					192,
					193,
					194
				].includes(id) || page === 9 || page === 1 && id >= 144 && id <= 147) {
					const index = buttons.push(0) - 1;
					fields.push((data) => {
						buttons[index] = scaled(data);
					});
				} else if (usage === 65593) {
					const index = buttons.length;
					buttons.push(0, 0, 0, 0);
					fields.push((data) => {
						const direction = value(data, i) - low;
						const step = high - low === 3 ? direction * 2 : direction;
						for (let j = 0; j < 4; j++) {
							const distance = Math.abs(j * 2 - step);
							buttons[index + j] = step >= 0 && step < 8 && (distance <= 1 || distance === 7) ? 1 : 0;
						}
					});
				} else if (page === 1 && (id >= 48 && id <= 56 || id >= 64 && id <= 70) || page === 2 && id >= 176 && id <= 208) {
					const index = axes.push(0) - 1;
					fields.push((data) => {
						axes[index] = scaled(data) * 2 - 1;
					});
				}
			}
		}
		if (fields.length) decoders.set(reportId, (data) => {
			if (data.byteLength * 8 < offset) return false;
			fields.forEach((read) => read(data));
			return true;
		});
	}
	return (data, reportId) => {
		if (!decoders.get(reportId)?.(data)) return null;
		return {
			axes: [...axes],
			buttons: [...buttons]
		};
	};
}
// src/profile.ts
const STICKS = [
	"roll",
	"pitch",
	"yaw",
	"throttle"
];
const stick = (axis, direction = 1) => ({
	axis,
	low: -direction,
	center: 0,
	high: direction
});
const press = (button) => ({
	button,
	rest: 0,
	momentary: true
});
const standardGamepad = {
	sticks: {
		roll: stick(2),
		pitch: stick(3, -1),
		yaw: stick(0),
		throttle: stick(1, -1)
	},
	switches: {
		arm: press(0),
		reset: press(1),
		mode: press(2),
		camera: press(3)
	},
	deadzone: .1
};
const djiSticks = {
	sticks: {
		roll: stick(0),
		pitch: stick(1),
		throttle: stick(2),
		yaw: stick(3)
	},
	switches: {},
	deadzone: .02
};
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const known = (value) => value !== void 0 && Number.isFinite(value) && Math.abs(value) <= 1.05;
function position(rule, input) {
	const value = input.axes[rule.axis];
	if (!known(value)) return null;
	const up = (value - rule.center) / (rule.high - rule.center);
	return clamp(up >= 0 ? up : (rule.center - value) / (rule.low - rule.center), -1, 1);
}
function soften(value, deadzone) {
	return Math.sign(value) * Math.max(0, Math.abs(value) - deadzone) / (1 - deadzone);
}
function place(rule, input) {
	if ("button" in rule) return (input.buttons[rule.button] ?? 0) > .5 === (rule.rest === 0) ? 1 : -1;
	const value = input.axes[rule.axis];
	return known(value) ? clamp((value - rule.off) / (rule.on - rule.off) * 2 - 1, -1, 1) : -1;
}
var Reader = class {
	profile;
	steps;
	#levels = {};
	#held = {};
	constructor(profile, steps = {}) {
		this.profile = profile;
		this.steps = steps;
	}
	read(input) {
		const { sticks, switches, deadzone = .02 } = this.profile;
		const value = (name) => soften(position(sticks[name], input) ?? 0, deadzone);
		return {
			roll: value("roll"),
			pitch: value("pitch"),
			yaw: value("yaw"),
			throttle: ((position(sticks.throttle, input) ?? -1) + 1) / 2,
			switches: Object.fromEntries(Object.entries(switches).map(([name, rule]) => [name, this.#switch(name, rule, input)]))
		};
	}
	release(name) {
		this.#levels[name] = 0;
	}
	#switch(name, rule, input) {
		const now = place(rule, input);
		const steps = this.steps[name];
		if (!rule.momentary || !steps) return now;
		const held = now > 0;
		if (held && !this.#held[name]) this.#levels[name] = ((this.#levels[name] ?? 0) + 1) % steps;
		this.#held[name] = held;
		return (this.#levels[name] ?? 0) / (steps - 1) * 2 - 1;
	}
};
// src/controllers.ts
const FLIGHT = [
	1,
	4,
	9,
	10,
	32,
	33,
	36
].map((usage) => ({
	usagePage: 2,
	usage
}));
const EDGETX = {
	vendorId: 4617,
	productId: 20308
};
const DJI = 11427;
const DJI_FPV_3 = {
	vendorId: DJI,
	productId: 4129
};
const FILTERS = [
	{
		usagePage: 1,
		usage: 4
	},
	{
		usagePage: 1,
		usage: 5
	},
	EDGETX,
	DJI_FPV_3
];
const MOVED = .4;
const matches = (device, wanted) => device.vendorId === wanted.vendorId && device.productId === wanted.productId;
function edgetxInput(data) {
	if (data.byteLength < 19 || data.byteLength > 20) return null;
	return {
		axes: Array.from({ length: 8 }, (_, index) => (data.getUint16(3 + index * 2, true) - 1024) / 1024),
		buttons: Array.from({ length: 24 }, (_, index) => data.getUint8(index >> 3) >> (index & 7) & 1)
	};
}
function identify(id) {
	const chrome = id.match(/^(.*?)\s*\((?:STANDARD GAMEPAD\s*)?Vendor: ([0-9a-f]{4}) Product: ([0-9a-f]{4})\)/i);
	const firefox = id.match(/^([0-9a-f]{1,4})-([0-9a-f]{1,4})-(.*)$/i);
	if (chrome) return {
		name: chrome[1] || id,
		vendor: parseInt(chrome[2], 16),
		product: parseInt(chrome[3], 16)
	};
	if (firefox) return {
		name: firefox[3] || id,
		vendor: parseInt(firefox[1], 16),
		product: parseInt(firefox[2], 16)
	};
	return {
		name: id,
		vendor: 0,
		product: 0
	};
}
var Controllers = class {
	#started = false;
	#silent = /* @__PURE__ */ new WeakSet();
	#sessions = /* @__PURE__ */ new Map();
	#fresh = /* @__PURE__ */ new Map();
	#listeners = /* @__PURE__ */ new Set();
	#detach = /* @__PURE__ */ new Map();
	active = null;
	#changed;
	#failed;
	#opened = /* @__PURE__ */ new Map();
	#gamepads = /* @__PURE__ */ new Map();
	#seen = /* @__PURE__ */ new Map();
	#minimumAxes;
	constructor(changed, failed = () => {}, options = {}) {
		this.#minimumAxes = options.minimumAxes ?? 0;
		this.#changed = changed;
		this.#failed = failed;
	}
	get hid() {
		return navigator.hid;
	}
	get usb() {
		return navigator.usb;
	}
	get serial() {
		return navigator.serial;
	}
	get devices() {
		return [...this.#opened.values(), ...this.#gamepads.values()].filter((device) => device.source !== "hid" || device.reports);
	}
	onReport(listener) {
		this.#listeners.add(listener);
		return () => {
			this.#listeners.delete(listener);
		};
	}
	start() {
		if (this.#started) return;
		this.#started = true;
		this.hid?.addEventListener("connect", (event) => this.#try(this.#openHid(event.device)));
		this.hid?.addEventListener("disconnect", (event) => this.#close(event.device));
		this.#try(this.hid?.getDevices().then((devices) => devices.forEach((device) => this.#try(this.#openHid(device)))));
		const screen = (device) => {
			if (!globalThis.document?.hidden && isScreen(device) && !this.#opened.has(device)) this.#try(this.#openScreen(device));
		};
		const serial = (port) => {
			if (globalThis.document?.hidden || this.#opened.has(port) || this.#silent.has(port) || !serialPort(port)) return;
			this.#try(this.#openSerial(port, true));
		};
		this.usb?.addEventListener("connect", (event) => screen(event.device));
		this.serial?.addEventListener("connect", (event) => {
			const port = event.target;
			this.#silent.delete(port);
			serial(port);
		});
		const resume = () => {
			if (globalThis.document?.hidden) return;
			this.#try(this.usb?.getDevices?.().then((devices) => devices.forEach(screen)));
			this.#try(this.serial?.getPorts?.().then((ports) => ports.forEach(serial)));
		};
		globalThis.document?.addEventListener("visibilitychange", resume);
		globalThis.addEventListener?.("pageshow", (event) => {
			if (event.persisted) resume();
		});
		resume();
	}
	async pairHid() {
		await this.#pairHid(FILTERS);
	}
	async pairFlightStick() {
		await this.#pairHid(FLIGHT);
	}
	async #pairHid(filters) {
		const devices = await pick(() => this.hid.requestDevice({ filters }));
		await Promise.all(devices.map((device) => this.#openHid(device)));
	}
	async pairScreen() {
		const device = await pick(() => this.usb.requestDevice({ filters: screenFilters }));
		if (!isScreen(device)) {
			if (/virtual joystick/i.test(device.productName ?? "")) throw new ControllerError("UseJoystickError", "Select the virtual joystick with pairHid()");
			throw noAnswer();
		}
		await this.#openScreen(device);
	}
	async pairSerial() {
		const port = await pick(() => this.serial.requestPort({ filters: [serialFilter] }));
		if (!serialPort(port)) throw noAnswer();
		this.#silent.delete(port);
		await this.#openSerial(port);
	}
	#openScreen(device) {
		const name = device.productName || (device.productId === 4129 ? "DJI RC 2" : "DJI RC");
		const id = [
			device.vendorId,
			device.productId,
			name
		].join(":");
		return this.#stream(device, this.usb, this.#make("usb", id, name, DJI, device.productId, djiSticks), (signal, sample, stale) => connectScreen(device, signal, sample, stale));
	}
	async #openSerial(port, automatic = false) {
		const controller = this.#make("serial", "DJI RC-N", "DJI RC-N", DJI, serialFilter.usbProductId, djiSticks);
		let answered = false;
		const silentSibling = () => automatic && !answered && [...this.#opened.values()].some((c) => c !== controller && c.source === "serial" && c.input);
		try {
			await this.#stream(port, this.serial, controller, (signal, sample, stale) => connectSerial(port, signal, (input) => {
				answered = true;
				sample(input);
			}, stale, silentSibling));
		} catch (error) {
			if (!(error instanceof ControllerError) || error.name !== "NoAnswerError" || !silentSibling()) throw error;
			this.#silent.add(port);
		}
	}
	async #stream(device, bus, controller, connect) {
		const previous = this.#sessions.get(device);
		if (previous) {
			if (this.#opened.has(device)) return previous;
			await previous.catch(() => {});
			return this.#stream(device, bus, controller, connect);
		}
		const resume = () => {
			if (document.hidden) return;
			document.removeEventListener("visibilitychange", resume);
			if (!this.#started) this.#try(this.#stream(device, bus, controller, connect));
		};
		const hide = () => {
			if (!document.hidden) return;
			this.#close(device);
			if (!this.#started) document.addEventListener("visibilitychange", resume);
		};
		if (globalThis.document?.hidden) return hide();
		const abort = new AbortController();
		const close = () => this.#close(device);
		const unplug = (event) => {
			if ((event.device ?? event.target) !== device) return;
			close();
			this.#failed(disconnected());
		};
		this.#opened.set(device, controller);
		bus.addEventListener("disconnect", unplug);
		globalThis.addEventListener?.("pagehide", close);
		globalThis.document?.addEventListener("visibilitychange", hide);
		this.#detach.set(device, () => {
			abort.abort();
			this.#fresh.delete(controller);
			controller.input = null;
			bus.removeEventListener("disconnect", unplug);
			globalThis.removeEventListener?.("pagehide", close);
			globalThis.document?.removeEventListener("visibilitychange", hide);
		});
		const session = connect(abort.signal, (input) => {
			this.#fresh.set(controller, performance.now());
			controller.input = input;
		}, () => this.#stale(controller)).catch((error) => {
			if (!abort.signal.aborted) throw failure(error, "transfer");
		}).finally(() => {
			this.#sessions.delete(device);
			close();
		});
		this.#sessions.set(device, session);
		return session;
	}
	#stale(controller) {
		this.#fresh.delete(controller);
		controller.input = null;
		this.#forget(controller);
	}
	poll() {
		for (const [controller, time] of this.#fresh) if (performance.now() - time >= 500) this.#stale(controller);
		const pads = navigator.getGamepads?.() ?? [];
		for (const [index, controller] of this.#gamepads) {
			if (pads[index]?.connected && pads[index].id === controller.key.split("|")[1]) continue;
			this.#gamepads.delete(index);
			this.#forget(controller);
		}
		for (const pad of pads) {
			if (!pad?.connected) continue;
			let controller = this.#gamepads.get(pad.index);
			if (!controller) {
				controller = this.#gamepad(pad);
				this.#gamepads.set(pad.index, controller);
			}
			controller.input = {
				axes: [...pad.axes],
				buttons: pad.buttons.map((button) => button.value)
			};
		}
		const usable = (c) => !!c.input && c.input.axes.length >= this.#minimumAxes;
		const direct = [...this.#opened.values()].filter(usable);
		const others = [...this.#gamepads.values()].filter((pad) => usable(pad) && !direct.some((controller) => controller.vendor === pad.vendor && controller.product === pad.product && controller.source !== "usb"));
		const candidates = [...direct, ...others];
		for (const controller of candidates) if (this.#moved(controller)) this.#activate(controller);
		if (!this.active || !candidates.includes(this.active)) this.#activate(candidates[0] ?? null);
	}
	#try(work) {
		work?.catch((error) => this.#failed(failure(error, "open")));
	}
	#activate(controller) {
		if (controller === this.active) return;
		this.active = controller;
		this.#changed();
	}
	#forget(controller) {
		this.#seen.delete(controller);
		if (this.active === controller) this.#activate(null);
	}
	#moved(controller) {
		const now = [...controller.input.axes, ...controller.input.buttons];
		const before = this.#seen.get(controller);
		if (before && !now.some((value, index) => Math.abs(value - before[index]) > MOVED)) return false;
		this.#seen.set(controller, now);
		return before !== void 0;
	}
	#make(source, id, name, vendor, product, preset) {
		return {
			key: [
				source,
				id,
				navigator.platform
			].join("|"),
			name,
			source,
			vendor,
			product,
			input: null,
			preset
		};
	}
	#gamepad(pad) {
		const { name, vendor, product } = identify(pad.id);
		const device = this.#make("gamepad", pad.id, name, vendor, product, pad.mapping === "standard" ? standardGamepad : null);
		device.mapping = pad.mapping;
		return device;
	}
	async #openHid(device) {
		const collections = device.collections ?? [];
		const known = matches(device, EDGETX) ? edgetxInput : matches(device, DJI_FPV_3) ? hidInput : null;
		const generic = collections.some(joystick);
		const sticks = generic || known ? collections.filter(joystick) : collections.filter((c) => FLIGHT.some((f) => c.usagePage === f.usagePage && c.usage === f.usage));
		if (!known && !sticks.length || this.#opened.has(device)) return;
		const reports = describe(sticks.length ? sticks : collections);
		const composite = sticks.length > 0 && sticks.length < collections.length;
		const decode = known ?? reader(reports, !generic);
		const controller = this.#make("hid", known ? device.productName : [
			device.vendorId,
			device.productId,
			device.productName
		].join(":"), device.productName, device.vendorId, device.productId, decode === hidInput ? djiSticks : null);
		this.#opened.set(device, controller);
		try {
			if (!device.opened) await device.open();
		} catch (error) {
			this.#opened.delete(device);
			throw failure(error, "open");
		}
		if (this.#opened.get(device) !== controller) return;
		controller.reports = reports;
		const receive = (event) => {
			const { data, reportId = 0 } = event;
			if (composite && !reports.some((report) => report.reportId === reportId)) return;
			controller.input = decode(data, reportId) ?? controller.input;
			this.#listeners.forEach((listener) => listener(controller, reportId, data));
		};
		this.#detach.set(device, () => {
			device.removeEventListener("inputreport", receive);
		});
		device.addEventListener("inputreport", receive);
	}
	#close(device) {
		this.#detach.get(device)?.();
		this.#detach.delete(device);
		const controller = this.#opened.get(device);
		this.#opened.delete(device);
		if (controller) this.#forget(controller);
	}
};
// src/wizard.ts
const STILL = .06;
const REST_TIME = 700;
const HOLD_TIME = 450;
const SWITCH_TIME = 700;
const usable = (value) => value !== void 0 && Number.isFinite(value) && Math.abs(value) <= 1.05;
var Wizard = class {
	#steps;
	#levels;
	#at = 0;
	#base = null;
	#steady = null;
	#candidate = null;
	#release = null;
	#sticks = {};
	#switches = {};
	#held = 0;
	constructor(switches = [], levels = {}) {
		this.#levels = levels;
		this.#steps = [
			"rest",
			"throttle-up",
			"throttle-down",
			"yaw-right",
			"pitch-forward",
			"roll-right",
			...switches.map((name) => `switch:${name}`)
		];
	}
	get state() {
		const done = this.#at >= this.#steps.length;
		return {
			step: this.#steps[Math.min(this.#at, this.#steps.length - 1)],
			number: Math.min(this.#at + 1, this.#steps.length),
			count: this.#steps.length,
			release: this.#release !== null,
			held: this.#held,
			profile: done ? {
				sticks: this.#sticks,
				switches: this.#switches
			} : null
		};
	}
	skip() {
		if (this.#at < this.#steps.length && this.state.step.startsWith("switch:")) this.#next();
	}
	feed(input, time) {
		if (this.#at >= this.#steps.length) return this.state;
		this.#held = 0;
		const step = this.state.step;
		if (this.#release) {
			const { axis, center } = this.#release;
			if (Math.abs(input.axes[axis] - center) < .2) this.#release = null;
			return this.state;
		}
		if (step === "rest") this.#rest(input, time);
		else if (step === "throttle-up") this.#push("throttle", input, time);
		else if (step === "throttle-down") this.#throttleDown(input, time);
		else if (step === "yaw-right") this.#push("yaw", input, time);
		else if (step === "pitch-forward") this.#push("pitch", input, time);
		else if (step === "roll-right") this.#push("roll", input, time);
		else this.#switch(step.slice(7), input, time);
		return this.state;
	}
	#next() {
		this.#at += 1;
		this.#steady = null;
		this.#candidate = null;
		this.#held = 0;
		if (this.#at < this.#steps.length && this.state.step.startsWith("switch:")) this.#base = null;
	}
	#still(value, time, duration) {
		if (!this.#steady || value.length !== this.#steady.value.length || value.some((entry, index) => Math.abs(entry - this.#steady.value[index]) > STILL)) this.#steady = {
			value,
			since: time
		};
		this.#held = Math.min(1, (time - this.#steady.since) / duration);
		return this.#held === 1;
	}
	#rest(input, time) {
		if (!this.#still(input.axes.map((value) => usable(value) ? value : 0), time, REST_TIME)) return;
		this.#base = {
			axes: [...input.axes],
			buttons: [...input.buttons]
		};
		this.#next();
	}
	#usedAxes() {
		return /* @__PURE__ */ new Set([...Object.values(this.#sticks).map((rule) => rule.axis), ...Object.values(this.#switches).flatMap((rule) => "axis" in rule ? [rule.axis] : [])]);
	}
	#furthest(input) {
		const used = this.#usedAxes();
		let best = null;
		input.axes.forEach((value, index) => {
			const base = this.#base.axes[index];
			if (used.has(index) || !usable(value) || !usable(base)) return;
			if (!best || Math.abs(value - base) > Math.abs(best.change)) best = {
				kind: "axis",
				index,
				change: value - base
			};
		});
		return best;
	}
	#push(name, input, time) {
		const moved = this.#furthest(input);
		if (!moved || Math.abs(moved.change) < .5) {
			this.#steady = null;
			return;
		}
		const value = input.axes[moved.index];
		if (!this.#still([moved.index, value], time, HOLD_TIME)) return;
		const center = this.#base.axes[moved.index];
		this.#sticks[name] = {
			axis: moved.index,
			low: 2 * center - value,
			center,
			high: value
		};
		this.#next();
		if (name !== "throttle") this.#release = {
			axis: moved.index,
			center
		};
	}
	#throttleDown(input, time) {
		const { axis, center: base, high } = this.#sticks.throttle;
		const value = input.axes[axis];
		const travel = high - base;
		if (!(Math.abs(travel) > 1.08 /* welcomedrone: RC 조종기는 끝까지 밀어도 ±.6 쯤인 것이 있음 */ ? Math.abs(value - base) < .2 : (base - value) * Math.sign(travel) > .5)) {
			this.#steady = null;
			return;
		}
		if (!this.#still([value], time, HOLD_TIME)) return;
		this.#sticks.throttle = {
			axis,
			low: value,
			center: (value + high) / 2,
			high
		};
		this.#next();
		if (Math.abs(travel) <= 1.08) this.#release = {
			axis,
			center: base
		};
	}
	#switch(name, input, time) {
		if (!this.#base) {
			this.#base = {
				axes: [...input.axes],
				buttons: [...input.buttons]
			};
			return;
		}
		if (!this.#candidate) {
			const axis = this.#furthest(input);
			const taken = new Set(Object.values(this.#switches).flatMap((rule) => "button" in rule ? [rule.button] : []));
			const button = input.buttons.findIndex((value, index) => !taken.has(index) && value > .5 !== (this.#base.buttons[index] ?? 0) > .5);
			if (button >= 0) this.#candidate = {
				kind: "button",
				index: button,
				change: 1,
				since: time
			};
			else if (axis && Math.abs(axis.change) > .4) this.#candidate = {
				...axis,
				since: time
			};
			return;
		}
		const { kind, index, since } = this.#candidate;
		if (kind === "axis" && Math.abs(input.axes[index] - this.#base.axes[index]) > Math.abs(this.#candidate.change)) this.#candidate.change = input.axes[index] - this.#base.axes[index];
		this.#held = Math.min(1, (time - since) / SWITCH_TIME);
		if (this.#held < 1) return;
		if (kind === "button") {
			const rest = this.#base.buttons[index] > .5 ? 1 : 0;
			this.#switches[name] = {
				button: index,
				rest,
				momentary: (input.buttons[index] > .5 ? 1 : 0) === rest
			};
		} else {
			const off = this.#base.axes[index];
			const momentary = Math.abs(input.axes[index] - off) < .2;
			const side = off > 0 ? 1 : -1;
			this.#switches[name] = !momentary && this.#levels[name] > 2 ? {
				axis: index,
				off: side,
				on: -side
			} : {
				axis: index,
				off,
				on: off + this.#candidate.change,
				momentary
			};
		}
		this.#next();
	}
};
export { ControllerError, Controllers, Reader, STICKS, Wizard, djiSticks, identify, standardGamepad };
