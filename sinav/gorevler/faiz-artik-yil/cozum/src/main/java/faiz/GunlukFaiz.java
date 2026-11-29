package faiz;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;

/** Günlük faiz: bakiye x yıllık oran / 100 / gün esası; 2 haneye yarım yukarı yuvarlanır. */
public final class GunlukFaiz {
  public static final int GUN_ESASI = 365;
  public static final int ARTIK_YIL_GUN_ESASI = 366;

  private GunlukFaiz() {}

  /** Sıfır ve negatif bakiyede faiz 0,00'dır. Gün esası 365. */
  public static BigDecimal hesapla(BigDecimal bakiye, BigDecimal yillikOran) {
    return hesapla(bakiye, yillikOran, GUN_ESASI);
  }

  /** Tahakkuk tarihi artık yıldaysa gün esası 366, değilse 365. */
  public static BigDecimal hesapla(BigDecimal bakiye, BigDecimal yillikOran, LocalDate tarih) {
    return hesapla(bakiye, yillikOran, tarih.isLeapYear() ? ARTIK_YIL_GUN_ESASI : GUN_ESASI);
  }

  private static BigDecimal hesapla(BigDecimal bakiye, BigDecimal yillikOran, int gunEsasi) {
    if (bakiye.signum() <= 0) return BigDecimal.ZERO.setScale(2);
    return bakiye.multiply(yillikOran).divide(BigDecimal.valueOf(100L * gunEsasi), 2, RoundingMode.HALF_UP);
  }
}
