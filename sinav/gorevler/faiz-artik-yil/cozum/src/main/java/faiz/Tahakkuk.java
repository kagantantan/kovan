package faiz;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

/** Gün sonu tahakkuku: açık ve faiz işleyen kartların günlük faizi. Sıfır tutar yazılmaz. */
public final class Tahakkuk {
  private Tahakkuk() {}

  /** Kart no -> günlük faiz; kart no sırasıyla. Gün esası 365. */
  public static Map<String, BigDecimal> hesapla(List<KartBakiye> kartlar) {
    return hesapla(kartlar, k -> GunlukFaiz.hesapla(k.faizeEsasBakiye(), k.yillikOran()));
  }

  /** Tahakkuk tarihi artık yıldaysa gün esası 366. */
  public static Map<String, BigDecimal> hesapla(List<KartBakiye> kartlar, LocalDate tarih) {
    return hesapla(kartlar, k -> GunlukFaiz.hesapla(k.faizeEsasBakiye(), k.yillikOran(), tarih));
  }

  private static Map<String, BigDecimal> hesapla(List<KartBakiye> kartlar, Function<KartBakiye, BigDecimal> faizHesabi) {
    Map<String, BigDecimal> hareketler = new LinkedHashMap<>();
    kartlar.stream()
        .filter(k -> k.durum() == 'A' && k.faizIsler())
        .sorted(Comparator.comparing(KartBakiye::kartNo))
        .forEach(k -> {
          BigDecimal faiz = faizHesabi.apply(k);
          if (faiz.signum() > 0) hareketler.put(k.kartNo(), faiz);
        });
    return hareketler;
  }

  public static BigDecimal toplam(Map<String, BigDecimal> hareketler) {
    return hareketler.values().stream().reduce(BigDecimal.ZERO.setScale(2), BigDecimal::add);
  }
}
