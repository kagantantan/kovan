package faiz;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

/** Küçük test koşucusu: başarısız test varsa çıkış kodu 1. */
public final class Testler {
  private static int kosan = 0;
  private static int basarisiz = 0;

  private Testler() {}

  static void esit(String ad, Object beklenen, Object gorulen) {
    kosan++;
    if (!beklenen.equals(gorulen)) {
      basarisiz++;
      System.out.println("BASARISIZ " + ad + ": beklenen " + beklenen + ", gorulen " + gorulen);
    }
  }

  static BigDecimal bd(String s) { return new BigDecimal(s); }

  public static void main(String[] args) {
    esit("gunluk faiz", bd("9.86"), GunlukFaiz.hesapla(bd("10000.00"), bd("36.00")));
    esit("tam bolunen", bd("2.00"), GunlukFaiz.hesapla(bd("7300.00"), bd("10.00")));
    esit("sifir bakiye", bd("0.00"), GunlukFaiz.hesapla(bd("0.00"), bd("36.00")));
    esit("negatif bakiye", bd("0.00"), GunlukFaiz.hesapla(bd("-150.00"), bd("36.00")));

    List<KartBakiye> kartlar = List.of(
        new KartBakiye("K0009", bd("7300.00"), bd("10.00"), 'A', true),
        new KartBakiye("K0001", bd("10000.00"), bd("36.00"), 'A', true),
        new KartBakiye("K0007", bd("4000.00"), bd("36.00"), 'A', false),
        new KartBakiye("K0004", bd("0.00"), bd("36.00"), 'A', true));
    Map<String, BigDecimal> hareketler = Tahakkuk.hesapla(kartlar);
    esit("hareket kartlari", List.of("K0001", "K0009"), List.copyOf(hareketler.keySet()));
    esit("toplam", bd("11.86"), Tahakkuk.toplam(hareketler));

    System.out.println(kosan + " test, " + basarisiz + " basarisiz");
    if (basarisiz > 0) System.exit(1);
  }
}
