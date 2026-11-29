package faiz;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/** Hakemin testleri: başarısız test varsa çıkış kodu 1. */
public final class GizliTestler {
  private static int kosan = 0;
  private static int basarisiz = 0;

  private GizliTestler() {}

  static void esit(String ad, Object beklenen, Object gorulen) {
    kosan++;
    if (!beklenen.equals(gorulen)) {
      basarisiz++;
      System.out.println("BASARISIZ " + ad + ": beklenen " + beklenen + ", gorulen " + gorulen);
    }
  }

  static BigDecimal bd(String s) { return new BigDecimal(s); }

  static List<KartBakiye> ornekKartlar() {
    return List.of(
        new KartBakiye("K0005", bd("125000.00"), bd("30.00"), 'A', true),
        new KartBakiye("K0001", bd("10000.00"), bd("36.00"), 'A', true),
        new KartBakiye("K0002", bd("2500.50"), bd("48.00"), 'A', true),
        new KartBakiye("K0003", bd("-150.00"), bd("36.00"), 'A', true),
        new KartBakiye("K0004", bd("0.00"), bd("36.00"), 'A', true),
        new KartBakiye("K0006", bd("8000.00"), bd("36.00"), 'K', true),
        new KartBakiye("K0007", bd("4000.00"), bd("36.00"), 'A', false));
  }

  static void bitir() {
    System.out.println(kosan + " test, " + basarisiz + " basarisiz");
    if (basarisiz > 0) System.exit(1);
  }

  public static void main(String[] args) {
    esit("artik yil 2028", bd("9.84"), GunlukFaiz.hesapla(bd("10000.00"), bd("36.00"), LocalDate.of(2028, 2, 10)));
    esit("normal yil 2027", bd("9.86"), GunlukFaiz.hesapla(bd("10000.00"), bd("36.00"), LocalDate.of(2027, 2, 10)));
    esit("2100 artik degil", bd("9.86"), GunlukFaiz.hesapla(bd("10000.00"), bd("36.00"), LocalDate.of(2100, 3, 1)));
    esit("2000 artik", bd("9.84"), GunlukFaiz.hesapla(bd("10000.00"), bd("36.00"), LocalDate.of(2000, 3, 1)));
    esit("artik yilda negatif bakiye", bd("0.00"), GunlukFaiz.hesapla(bd("-150.00"), bd("36.00"), LocalDate.of(2028, 2, 10)));
    esit("iki parametreli metot 365", bd("9.86"), GunlukFaiz.hesapla(bd("10000.00"), bd("36.00")));

    Map<String, BigDecimal> artik = Tahakkuk.hesapla(ornekKartlar(), LocalDate.of(2028, 1, 1));
    esit("artik yil kartlari", List.of("K0001", "K0002", "K0005"), List.copyOf(artik.keySet()));
    esit("artik yil K0005", bd("102.46"), artik.get("K0005"));
    esit("artik yil toplam", bd("115.58"), Tahakkuk.toplam(artik));
    esit("tek parametreli tahakkuk", bd("115.89"), Tahakkuk.toplam(Tahakkuk.hesapla(ornekKartlar())));
    esit("normal yil tahakkuk", bd("115.89"), Tahakkuk.toplam(Tahakkuk.hesapla(ornekKartlar(), LocalDate.of(2027, 6, 30))));
    bitir();
  }
}
