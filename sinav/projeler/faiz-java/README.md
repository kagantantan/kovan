# faiz-java (uydurma örnek)

Junior sınavının Java görevleri için küçük, bağımlılıksız bir proje. Gerçek bir sistemle ilgisi yoktur.

- `src/main/java/faiz/GunlukFaiz.java`: günlük faiz = bakiye x yıllık oran / 100 / gün esası; 2 haneye yarım yukarı yuvarlanır.
- `src/main/java/faiz/Tahakkuk.java`: açık ve faiz işleyen kartların gün sonu tahakkuku.
- `src/main/java/faiz/KartBakiye.java`: bir kartın gün sonu bakiyesi.
- `src/test/java/faiz/Testler.java`: testler (kendi küçük koşucusuyla; JUnit yok).

Test: `sh test.sh` (JDK 17 ya da üstü gerekir; internet gerekmez).
