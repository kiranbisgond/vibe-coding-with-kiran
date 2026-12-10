export class AudioManager {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxVolume = 0.75;
  private musicVolume = 0.3;
  private muted = false;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicActive = false;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain.connect(this.ctx.destination);
      this.musicGain.connect(this.ctx.destination);
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setVolumes(sfxVolume: number, musicVolume: number, muted: boolean): void {
    this.sfxVolume = sfxVolume;
    this.musicVolume = musicVolume;
    this.muted = muted;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume, now, 0.03);
    this.musicGain.gain.setTargetAtTime(this.muted ? 0 : this.musicVolume * 0.22, now, 0.08);
  }

  public startMusic(): void {
    if (this.musicActive) return;
    this.musicActive = true;
    // Gentle warm supermarket lounge chord progression
    const chords = [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 349.23], // G7
    ];

    const scheduleChord = () => {
      if (!this.musicActive) return;
      if (this.ctx && this.musicGain && this.ctx.state === 'running' && !this.muted && this.musicVolume > 0.01) {
        const chord = chords[this.musicStep % chords.length];
        this.musicStep++;
        const now = this.ctx.currentTime;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(920, now);
        filter.connect(this.musicGain);

        chord.forEach((freq, idx) => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          const env = this.ctx.createGain();
          osc.type = idx === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(freq, now);

          env.gain.setValueAtTime(0.0001, now);
          env.gain.linearRampToValueAtTime(0.14 / chord.length, now + 0.35);
          env.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);

          osc.connect(env);
          env.connect(filter);
          osc.start(now + idx * 0.04);
          osc.stop(now + 3.3);
        });
      }
      this.musicTimer = window.setTimeout(scheduleChord, 3100);
    };

    scheduleChord();
  }

  public stopMusic(): void {
    this.musicActive = false;
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public playFootstep(sprinting: boolean): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    // Soft ceramic tile heel tap
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    const baseFreq = sprinting ? 145 + Math.random() * 28 : 115 + Math.random() * 20;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.055);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(sprinting ? 480 : 340, now);
    filter.Q.setValueAtTime(1.4, now);

    const amp = sprinting ? 0.17 : 0.1;
    env.gain.setValueAtTime(amp, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playDoorChime(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    this.unlock();
    const now = this.ctx.currentTime;
    const notes = [880, 659.25]; // A5 -> E5 retail entry chime
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.14);

      env.gain.setValueAtTime(0.001, now + i * 0.14);
      env.gain.linearRampToValueAtTime(0.16, now + i * 0.14 + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.14 + 0.5);

      osc.connect(env);
      env.connect(this.sfxGain);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.55);
    });
  }

  public playScannerBeep(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    this.unlock();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2480, now);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3400, now);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.16, now + 0.008);
    env.gain.setValueAtTime(0.14, now + 0.08);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playInteract(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    this.unlock();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.07);

    env.gain.setValueAtTime(0.14, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playSwitch(on: boolean): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    this.unlock();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(on ? 420 : 280, now);
    osc.frequency.exponentialRampToValueAtTime(on ? 680 : 170, now + 0.045);

    env.gain.setValueAtTime(0.2, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playFlashlight(on: boolean): void {
    this.playSwitch(on);
  }

  public playBoxPickup(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    this.unlock();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(310, now + 0.09);
    env.gain.setValueAtTime(0.22, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playBoxDrop(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    this.unlock();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.11);
    env.gain.setValueAtTime(0.24, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playStockPlace(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    this.unlock();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    const pitch = 560 + Math.random() * 90;
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.38, now + 0.065);
    env.gain.setValueAtTime(0.18, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playOrderConfirm(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    this.unlock();
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      env.gain.setValueAtTime(0.001, now + i * 0.07);
      env.gain.linearRampToValueAtTime(0.18, now + i * 0.07 + 0.012);
      env.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.25);
      osc.connect(env);
      env.connect(this.sfxGain);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.28);
    });
  }

  public playBoxEmpty(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    this.unlock();
    const now = this.ctx.currentTime;
    const notes = [659.25, 987.77];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      env.gain.setValueAtTime(0.15, now + i * 0.06);
      env.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.18);
      osc.connect(env);
      env.connect(this.sfxGain);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.2);
    });
  }

  public playError(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    this.unlock();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.linearRampToValueAtTime(140, now + 0.12);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, now);
    env.gain.setValueAtTime(0.12, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playCashRegister(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    this.unlock();
    const now = this.ctx.currentTime;
    const notes = [1046.5, 1318.51, 1567.98]; // C6 -> E6 -> G6 crisp register chime
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      env.gain.setValueAtTime(0.001, now + i * 0.055);
      env.gain.linearRampToValueAtTime(0.18, now + i * 0.055 + 0.01);
      env.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.32);
      osc.connect(env);
      env.connect(this.sfxGain);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.35);
    });
  }

  public dispose(): void {
    this.stopMusic();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
