(() => {
	const picker = document.getElementById('musicPicker');
	const label = document.getElementById('musicLabel');
	const status = document.getElementById('musicStatus');
	const video = document.getElementById('videoElement');
	const videoModal = document.getElementById('videoPlayerModal');
	const tracks = {
		village: {
			bpm: 100, wave: 'triangle',
			melody: [72, 76, 79, 76, 74, 77, 81, 77, 76, 79, 84, 79, 74, 71, 67, null,
				72, 76, 79, 84, 81, 77, 74, null, 76, 79, 81, 79, 74, 71, 72, null],
			bass: [48, 50, 52, 43, 48, 53, 45, 43]
		},
		sunset: {
			bpm: 72, wave: 'sine',
			melody: [69, null, 72, 76, 74, null, 72, null, 67, 71, 74, null, 72, null, 71, null,
				69, 72, 76, null, 77, 76, 72, null, 67, 71, 74, null, 72, 71, 69, null],
			bass: [45, 53, 43, 48, 45, 53, 43, 40]
		},
		arcade: {
			bpm: 126, wave: 'square',
			melody: [76, 79, 81, null, 81, 84, 83, 79, 77, 81, 84, 81, 79, 74, 76, null,
				76, 79, 81, 84, 86, 84, 83, 79, 77, 81, 79, 77, 74, 76, 72, null],
			bass: [45, 45, 53, 43, 45, 48, 53, 43]
		}
	};
	const buttons = [...picker.querySelectorAll('[data-track]')];
	let context, output, bus, timer;
	let request = 0;
	let active = 'off';
	let manualChoice = false;
	const defaultTrack = 'village';

	function setVolume() {
		if (!output) return;
		const quiet = document.hidden || (videoModal?.classList.contains('active') && video && !video.paused && !video.ended);
		output.gain.setTargetAtTime(quiet ? 0 : 1.8, context.currentTime, 0.05);
	}

	function note(midi, start, length, wave, volume) {
		const oscillator = context.createOscillator();
		const envelope = context.createGain();
		oscillator.type = wave;
		oscillator.frequency.value = 440 * 2 ** ((midi - 69) / 12);
		envelope.gain.setValueAtTime(0, start);
		envelope.gain.linearRampToValueAtTime(volume, start + 0.014);
		envelope.gain.exponentialRampToValueAtTime(0.0001, start + length);
		oscillator.connect(envelope).connect(bus);
		oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
		oscillator.start(start);
		oscillator.stop(start + length + 0.01);
	}

	function stop() {
		clearInterval(timer);
		if (bus) bus.disconnect();
		bus = null;
	}

	function loop(track) {
		bus = context.createGain();
		bus.connect(output);
		const step = 30 / track.bpm;
		let next = context.currentTime + 0.04;
		let position = 0;
		const schedule = () => {
			// Do not replay a backlog of notes after a browser throttles the tab.
			if (next < context.currentTime) next = context.currentTime + 0.04;
			while (next < context.currentTime + 0.15) {
				const pitch = track.melody[position];
				if (pitch !== null) note(pitch, next, step * 0.86, track.wave, track.wave === 'square' ? 0.026 : 0.058);
				const root = track.bass[Math.floor(position / 4)];
				if (position % 4 === 0) note(root, next, step * 1.7, 'triangle', 0.07);
				if (position % 4 === 2 && track !== tracks.sunset) note(root + 7, next, step * 1.2, 'triangle', 0.045);
				position = (position + 1) % track.melody.length;
				next += step;
			}
		};
		schedule();
		timer = setInterval(schedule, 45);
	}

	function reflect(value) {
		active = value;
		picker.dataset.playing = String(value !== 'off');
		buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.track === value)));
		label.title = value === 'off' ? 'Chọn nhạc nền' : buttons.find(button => button.dataset.track === value).textContent;
	}

	async function select(value, automatic = false) {
		const id = ++request;
		status.textContent = '';
		try {
			if (value !== 'off') {
				if (!context) {
					const Audio = window.AudioContext || window.webkitAudioContext;
					if (!Audio) throw new Error('AudioContext unavailable');
					context = new Audio();
					output = context.createGain();
					output.connect(context.destination);
				}
				await context.resume();
			}
			if (id !== request) return;
			if (value !== active) {
				stop();
				if (value !== 'off') {
					setVolume();
					loop(tracks[value]);
				}
				reflect(value);
			}
			if (!automatic) {
				picker.open = false;
				label.focus();
			}
		} catch {
			if (id === request && !automatic) status.textContent = 'Không phát được nhạc trên trình duyệt này.';
		}
	}

	buttons.forEach(button => button.addEventListener('click', () => {
		manualChoice = true;
		select(button.dataset.track);
	}));
	const unlock = event => {
		if (!event.isTrusted || manualChoice || active !== 'off' || event.target.closest?.('[data-track]')) return;
		select(defaultTrack, true);
	};
	['pointerup', 'click', 'keydown'].forEach(type => document.addEventListener(type, unlock, true));
	document.addEventListener('click', event => {
		if (!picker.contains(event.target)) picker.open = false;
	});
	picker.addEventListener('keydown', event => {
		if (event.key === 'Escape' && picker.open) {
			picker.open = false;
			label.focus();
		}
		event.stopPropagation();
	});
	document.addEventListener('visibilitychange', setVolume);
	if (video) ['play', 'pause', 'ended', 'emptied', 'error'].forEach(type => video.addEventListener(type, setVolume));
	reflect('off');
	select(defaultTrack, true);
})();
