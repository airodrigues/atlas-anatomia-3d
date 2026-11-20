const WINDOW = 120;

/** Tempos por quadro numa janela móvel de 120 amostras. */
export class FrameStats {
  private readonly samples = new Float32Array(WINDOW);
  private count = 0;
  private next = 0;

  push(ms: number): void {
    this.samples[this.next] = ms;
    this.next = (this.next + 1) % WINDOW;
    this.count = Math.min(WINDOW, this.count + 1);
  }

  reset(): void {
    this.count = 0;
    this.next = 0;
  }

  get avgMs(): number {
    if (!this.count) return 0;
    let sum = 0;
    for (let i = 0; i < this.count; i++) sum += this.samples[i]!;
    return sum / this.count;
  }

  get p95Ms(): number {
    if (!this.count) return 0;
    const sorted = Array.from(this.samples.subarray(0, this.count)).sort((a, b) => a - b);
    return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)]!;
  }

  get fps(): number {
    const avg = this.avgMs;
    return avg ? 1000 / avg : 0;
  }
}
