// Uykuyu saymayan süre: bilgisayar uyurken (Mac'in kapağı kapalı, pilde) geçen zaman süre sınırına sayılmaz.
// Uykuda süreç donar; uyanınca Date.now() ve zamanlayıcılar ileri atlar ve sınırı çoktan geçmiş bulur. F-010'da
// 12 süre aşımının 5'i böyleydi: 45 dakikalık sınırın 43-51 dakikası uykuda geçmişti.
// Saat kısa aralıklarla bakar; iki bakış arası eşikten uzunsa (süreç donmuşsa) aradaki süreyi uyku sayar.
// Ajan çağrıları ve test komutları beklerken olay döngüsü boştur; eşiği aşan bir boşluk ancak uykuda olur.

export interface UyanikSecenek {
  adim_ms?: number;        // kaç ms'de bir bakılır
  esik_ms?: number;        // iki bakış arası bundan uzunsa aradaki süre uyku sayılır
  simdi?: () => number;    // testler için
}

const ESIK_MS = 30_000;

export class UyanikSaat {
  private son: number;
  private uyanik = 0;
  private uyku = 0;
  private readonly simdi: () => number;
  private readonly esik: number;
  private aralik: ReturnType<typeof setInterval> | null;

  /** her_bakista: her bakıştan sonra çağrılır (zamanlayıcı sınırı burada denetler). */
  constructor(secenek: UyanikSecenek = {}, her_bakista?: () => void) {
    this.simdi = secenek.simdi ?? (() => Date.now());
    const adim = secenek.adim_ms ?? 5_000;
    this.esik = Math.max(secenek.esik_ms ?? ESIK_MS, adim * 3);
    this.son = this.simdi();
    this.aralik = setInterval(() => { this.bak(); her_bakista?.(); }, adim);
    this.aralik.unref?.();
  }

  /** Son bakıştan bu yana geçen süreyi uyanık ya da uyku hanesine yazar. */
  bak(): void {
    const t = this.simdi();
    const fark = Math.max(0, t - this.son);
    this.son = t;
    if (fark > this.esik) this.uyku += fark;
    else this.uyanik += fark;
  }

  uyanikMs(): number { this.bak(); return this.uyanik; }
  uykuMs(): number { this.bak(); return this.uyku; }
  dur(): void { if (this.aralik) clearInterval(this.aralik); this.aralik = null; }
}

/** sure_ms kadar uyanık süre geçince cb bir kez çalışır; uykuda geçen süre sayılmaz. */
export function uyanikZamanlayici(sure_ms: number, cb: () => void, secenek: UyanikSecenek = {}): { saat: UyanikSaat; iptal: () => void } {
  // Kısa sınırlarda (testler) sık bak; uzun sınırlarda 5 saniyede bir yeter
  const adim = secenek.adim_ms ?? Math.min(5_000, Math.max(20, Math.floor(sure_ms / 20)));
  let bitti = false;
  const saat: UyanikSaat = new UyanikSaat({ ...secenek, adim_ms: adim }, () => {
    if (bitti || saat.uyanikMs() < sure_ms) return;
    iptal();
    cb();
  });
  const iptal = () => { bitti = true; saat.dur(); };
  return { saat, iptal };
}

/** "43 dk" ya da "50 sn": süre aşımı mesajlarında uykuda geçen süre için. */
export function sureMetni(ms: number): string {
  const sn = Math.round(ms / 1000);
  return sn >= 90 ? `${Math.round(sn / 60)} dk` : `${sn} sn`;
}
