# Couverture simulation du catalogue

Généré par `node scripts/measure-sim-coverage.mjs` le 2026-12-17. Détail par pièce : [sim-coverage.csv](sim-coverage.csv).
Classement par règles (titre, famille, propriétés, ligne SPICE) : à affiner via surcharges, pas parole d’évangile.

## Potentiel

- Simulé aujourd’hui : **268** / 1600 (16.8 %)
- Avec les modèles déjà écrits (mapping + retour visuel Fritzing) : **373** (23.3 %)
- En ajoutant les pièces « netlist » (fils, connecteurs, passifs linéaires) : **683** (42.7 %)

## Répartition par niveau

| Niveau | Total | Wokwi | Fritzing | Part |
| --- | ---: | ---: | ---: | ---: |
| simulé | 268 | 47 | 221 | 16.8 % |
| modèle-existant | 86 | 0 | 86 | 5.4 % |
| mcu-supporté | 19 | 0 | 19 | 1.2 % |
| netlist | 310 | 0 | 310 | 19.4 % |
| à-modéliser | 545 | 2 | 543 | 34.1 % |
| mcu-non-supporté | 129 | 2 | 127 | 8.1 % |
| décoratif | 4 | 0 | 4 | 0.3 % |
| inconnu | 239 | 0 | 239 | 14.9 % |

## Modèle existant, à brancher (Fritzing)

| Comportement | Pièces | Modèle existant |
| --- | ---: | :---: |
| `pushbutton` | 13 | oui |
| `led` | 11 | oui |
| `seven-segment` | 10 | oui |
| `relay` | 8 | oui |
| `potentiometer` | 7 | oui |
| `sensor-module` | 7 | oui |
| `switch` | 6 | oui |
| `rotary-encoder` | 3 | oui |
| `resistor` | 3 | oui |
| `stepper` | 3 | oui |
| `servo` | 3 | oui |
| `chip:ws2812` | 2 | oui |
| `chip:ssd1306` | 2 | oui |
| `joystick` | 2 | oui |
| `chip:sdcard` | 1 | oui |
| `chip:hx711` | 1 | oui |
| `chip:ir-receiver` | 1 | oui |
| `led-bar` | 1 | oui |
| `chip:hcsr04` | 1 | oui |
| `rgb-led` | 1 | oui |

## À modéliser (par nombre de pièces couvertes)

| Comportement | Pièces | Modèle existant |
| --- | ---: | :---: |
| `analog-sensor` | 77 | non |
| `analog-ic` | 66 | non |
| `regulator` | 62 | non |
| `battery` | 45 | non |
| `transistor` | 44 | non |
| `diode` | 30 | non |
| `chip:radio-module` | 24 | non |
| `chip:gps` | 21 | non |
| `chip:eeprom-spi` | 18 | non |
| `led-matrix` | 18 | non |
| `chip:bt-uart` | 17 | non |
| `chip:logic-4000` | 16 | non |
| `dc-motor` | 16 | non |
| `chip:led-driver` | 11 | non |
| `chip:usb-uart` | 9 | non |
| `chip:nrf24` | 9 | non |
| `instrument` | 9 | non |
| `spice-source` | 7 | non |
| `chip:logic-74xx` | 6 | non |
| `chip:rfid` | 6 | non |
| `chip:l298-l293` | 5 | non |
| `chip:ne555` | 4 | non |
| `spice-nonlinear` | 3 | non |
| `chip:shift-595` | 2 | non |
| `chip:ds1302` | 2 | non |
| `chip:uln2003` | 2 | non |
| `chip:bmp180-280` | 2 | non |
| `speaker` | 2 | non |
| `irRemote` | 1 | non |
| `rotaryDialer` | 1 | non |

## Cartes MCU par cœur

| Cœur | Cartes | Supporté |
| --- | ---: | :---: |
| `picaxe` | 20 | non |
| `autre` | 17 | non |
| `atmega328p` | 16 | oui |
| `avr-autre` | 12 | non |
| `pic` | 12 | non |
| `sbc` | 9 | non |
| `attiny` | 7 | non |
| `atmega32u4` | 7 | non |
| `basic-stamp` | 7 | non |
| `stm32` | 7 | non |
| `mbed` | 5 | non |
| `teensy` | 5 | non |
| `intel` | 5 | non |
| `atmega2560` | 4 | oui |
| `esp8266` | 4 | non |
| `netduino` | 4 | non |
| `spresense` | 4 | non |
| `rp2040` | 3 | oui |
| `esp32` | 2 | non |
| `sam3x` | 1 | non |
| `msp430` | 1 | non |

## Lignes SPICE Fritzing

- FZP avec `<spice>` : **159** / 1549 (dont 45 avec `<model>`)

| Nature | Pièces |
| --- | ---: |
| linear | 64 |
| nonlinear | 54 |
| source | 36 |
| other | 5 |

## Pièces ayant des blocs eBlockly

35 pièces mappées vers des blocs. Priorité pédagogique : celles-ci d’abord.

| Niveau | Total | Wokwi | Fritzing | Part |
| --- | ---: | ---: | ---: | ---: |
| simulé | 24 | 24 | 0 | 68.6 % |
| mcu-supporté | 2 | 0 | 2 | 5.7 % |
| mcu-non-supporté | 9 | 2 | 7 | 25.7 % |

## Familles Fritzing encore inconnues (à classer)

| Famille | Pièces |
| --- | ---: |
| sparkfun Logic IC | 12 |
| CTB01x8 | 11 |
| Generic IC | 8 |
| sparkfun Flash Memory | 6 |
| sparkfun Antenna (Chip) | 6 |
| sparkfun LCD (Graphical) | 5 |
| sparkfun Step-down IC | 5 |
| sparkfun starboard_gnd | 4 |
| sparkfun USB Plug | 4 |
| sparkfun DSP | 4 |
| sparkfun Serial IC | 4 |
| sparkfun LittleBits | 3 |
| sparkfun PIC ISCP | 3 |
| sparkfun USB IC | 3 |
| sparkfun Data Storage IC | 3 |
| sparkfun TRIAC | 3 |
| sparkfun Varistor | 3 |
| sparkfun Switching supply controller | 3 |
| sparkfun Fuse (Resettable) | 3 |
| sparkfun Darlington Driver (Array) | 3 |
| sparkfun Camera | 3 |
| Memory | 2 |
| FRC | 2 |
| WeMos D1 Mini | 2 |
| chipKIT | 2 |
