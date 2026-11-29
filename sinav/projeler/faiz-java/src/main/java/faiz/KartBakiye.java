package faiz;

import java.math.BigDecimal;

/** Bir kartın gün sonu bakiyesi. durum: 'A' açık, 'K' kapalı. faizIsler: karta faiz tahakkuk eder mi. */
public record KartBakiye(String kartNo, BigDecimal faizeEsasBakiye, BigDecimal yillikOran, char durum, boolean faizIsler) {}
