package faiz;

import java.math.BigDecimal;
import java.math.RoundingMode;

/** Günlük faiz: bakiye x yıllık oran / 100 / gün esası; 2 haneye yarım yukarı yuvarlanır. */
public final class GunlukFaiz {
  public static final int GUN_ESASI = 365;

  private GunlukFaiz() {}

  /** Sıfır ve negatif bakiyede faiz 0,00'dır. */
  public static BigDecimal hesapla(BigDecimal bakiye, BigDecimal yillikOran) {
    if (bakiye.signum() <= 0) return BigDecimal.ZERO.setScale(2);
    return bakiye.multiply(yillikOran).divide(BigDecimal.valueOf(100L * GUN_ESASI), 2, RoundingMode.HALF_UP);
  }
}
