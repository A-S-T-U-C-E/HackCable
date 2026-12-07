# Analyse doublons — mapping-composants-cartes.csv

Généré: 2026-12-06T17:46:15.036Z
Source: `F:\Logiciels\Arduino_graphique\HackCable\docs\mapping-composants-cartes.csv`

- Lignes: **1632**
- Cartes liées (`board` + board_id): **50**
- Périphériques liés: **20**
- Entrées runtime (board|peripheral): **70**
- Doublons de ligne logique: **0**
- id_hackcable dupliqués: **0**
- software_key dupliqués: **0**
- board_id dupliqués (cartes): **0**
- label_filtre dupliqués (périphériques): **3**

## Verdict

Pas de doublon d’identité stricte (`id_hackcable`, ligne logique).

Plusieurs périphériques partagent le même `label_filtre` (ex. LCD 1602/2004) — normal pour le filtre.

## id_hackcable

_Aucun_

## software_key

_Aucun_

## board_id (cartes)

_Aucun_

## label_filtre (périphériques)

| label_filtre | × | numeros | détail |
| --- | ---: | --- | --- |
| `écran LCD` | 2 | 57, 58 | peripheral wokwi pack:seeed key:lcd1602 · peripheral wokwi pack:seeed key:lcd2004 |
| `bouton poussoir` | 2 | 60, 83 | peripheral wokwi key:pushbutton · peripheral wokwi key:pushbutton6mm |
| `potentiomètre` | 2 | 61, 64 | peripheral wokwi key:potentiometer · peripheral wokwi key:slidePotentiometer |

## Périphériques liés (aperçu)

| id | key | label | pack | keywords |
| ---: | --- | --- | --- | --- |
| 1 | `led` | LED | `` | `led|digital` |
| 2 | `rgbLed` | LED RGB | `` | `led|rgb|digital` |
| 3 | `ledBar` | bargraphe LED Grove | `seeed` | `grove|led_bar|led|dht|temperature|humidity|wifi|esp|iot|lcd_rgb` |
| 4 | `neoPixel` | NeoPixel | `` | `led|neopixel` |
| 7 | `lcd1602` | écran LCD | `seeed` | `grove|lcd_rgb|lcd|dht|temperature|humidity|led_bar|wifi|esp|iot` |
| 8 | `lcd2004` | écran LCD | `seeed` | `grove|lcd_rgb|lcd|dht|temperature|humidity|led_bar|wifi|esp|iot` |
| 9 | `buzzer` | buzzer | `` | `buzzer|tone|sound` |
| 10 | `pushbutton` | bouton poussoir | `` | `sensor|digital|button` |
| 11 | `potentiometer` | potentiomètre | `` | `sensor|analog` |
| 12 | `slideSwitch` | interrupteur | `` | `sensor|digital` |
| 14 | `slidePotentiometer` | potentiomètre | `` | `sensor|analog` |
| 16 | `dht22` | Capteur DHT | `dht` | `dht|temperature|humidity|sensor` |
| 17 | `hcsr04` | HC-SR04 | `` | `ultrasonic|sensor|distance` |
| 18 | `ntcTemperature` | capteur de température | `ds18b20` | `temperature|sensor|ds18b20` |
| 21 | `servo` | servomoteur | `servo` | `servo|motor|actuator` |
| 25 | `ds1307` | horloge / temps | `ntpclient` | `time|clock|ntp|network` |
| 36 | `ks2eRelay` | relais | `relay` | `relay|actuator|mosfet` |
| 38 | `pushbutton6mm` | bouton poussoir | `` | `sensor|digital|button` |
| 47 | `mpu6050` | accéléromètre / gyroscope | `x-nucleo-iks01a3` | `imu|accelerometer|gyroscope|sensor|gyro|magnet|humidity|temperature|pressure` |
| 50 | `pca9685` | servomoteur (PCA9685) | `servo` | `servo|motor|actuator|pwm` |

