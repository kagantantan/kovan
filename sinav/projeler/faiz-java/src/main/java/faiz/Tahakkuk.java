package faiz;

import java.math.BigDecimal;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Gün sonu tahakkuku: açık ve faiz işleyen kartların günlük faizi. Sıfır tutar yazılmaz. */
public final class Tahakkuk {
  private Tahakkuk() {}

  /** Kart no -> günlük faiz; kart no sırasıyla. */
  public static Map<String, BigDecimal> hesapla(List<KartBakiye> kartlar) {
    Map<String, BigDecimal> hareketler = new LinkedHashMap<>();
    kartlar.stream()
        .filter(k -> k.durum() == 'A' && k.faizIsler())
        .sorted(Comparator.comparing(KartBakiye::kartNo))
        .forEach(k -> {
          BigDecimal faiz = GunlukFaiz.hesapla(k.faizeEsasBakiye(), k.yillikOran());
          if (faiz.signum() > 0) hareketler.put(k.kartNo(), faiz);
        });
    return hareketler;
  }

  public static BigDecimal toplam(Map<String, BigDecimal> hareketler) {
    return hareketler.values().stream().reduce(BigDecimal.ZERO.setScale(2), BigDecimal::add);
  }
}
