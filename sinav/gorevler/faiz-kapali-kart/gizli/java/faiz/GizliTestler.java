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
    Map<String, BigDecimal> hareketler = Tahakkuk.hesapla(ornekKartlar());
    esit("kapali ve faiz islemeyen kart yok, sira kart no", List.of("K0001", "K0002", "K0005"), List.copyOf(hareketler.keySet()));
    esit("K0001", bd("9.86"), hareketler.get("K0001"));
    esit("K0002", bd("3.29"), hareketler.get("K0002"));
    esit("K0005", bd("102.74"), hareketler.get("K0005"));
    esit("toplam", bd("115.89"), Tahakkuk.toplam(hareketler));
    esit("yalniz kapali kart", List.of(), List.copyOf(Tahakkuk.hesapla(List.of(
        new KartBakiye("K0100", bd("5000.00"), bd("36.00"), 'K', true))).keySet()));
    bitir();
  }
}
