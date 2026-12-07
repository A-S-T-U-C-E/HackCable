# Concordance HackCable ↔ blocs / cartes (µcBlockly)

> HackCable est alimenté par **Wokwi elements** + **fritzing/fritzing-parts** (sources externes non modifiables).
> Les écarts se corrigent côté **µcBlockly / BlocklyDuino / electroBlockly** (ids cartes, aliases SysML `µc`/`uc`, keywords).

Généré: 2026-12-02T00:34:17.628Z

- Cartes Blockly (BOARD_PROFILES) : **52**
- MCU / cartes dans export HackCable : **159**
- Correspondances nettes : **17**
- Correspondances faibles : **3**
- Cartes Blockly sans équivalent HackCable : **32**
- MCU HackCable sans carte Blockly : **144**

## Actions recommandées (côté blocs uniquement)

1. **Aliases SysML / import** : pour chaque carte Blockly utilisée dans Draw.io, documenter la valeur `µc=` attendue = `boardId` Blockly (ex. `µc=arduino_uno`), pas l’id numérique HackCable.
2. **Cartes présentes dans HackCable mais absentes ou mal nommées dans Blockly** : ajouter un `BOARD_PROFILES` ou un alias de résolution (`resolveBoardMenuId`) — ne pas modifier HackCable.
3. **Cartes Blockly sans pièce HackCable** : pas de rendu câblage possible ; soit accepter l’écart, soit mapper vers la pièce Wokwi/Fritzing la plus proche via une table d’alias côté host.
4. **Composants périphériques** : la concordance se fait par **keywords / blocs d’extension**, pas par id HackCable.

## Correspondances cartes (alias / fuzzy ≥ 0.7)

| boardId Blockly | Nom Blockly | Id HackCable | Nom HackCable | Score | Via |
| --- | --- | ---: | --- | ---: | --- |
| `arduino_due_x` | Arduino Due | 10137 | Arduino Due (Rev2b) | 0.85 | fuzzy |
| `arduino_esplora` | Arduino Esplora | 10138 | Arduino Esplora (Rev4) | 1.00 | fuzzy |
| `arduino_ethernet` | Arduino Ethernet | 10139 | Arduino Board Ethernet | 1.00 | fuzzy |
| `arduino_mega` | Arduino Mega | 26 | Arduino Mega | 1.00 | alias |
| `arduino_megaADK` | Arduino Mega ADK | 26 | Arduino Mega | 0.85 | fuzzy |
| `arduino_nano` | Arduino Nano | 27 | Arduino Nano | 1.00 | alias |
| `arduino_pro16` | Arduino Pro Mini 5V | 10144 | Arduino Pro | 0.85 | fuzzy |
| `arduino_pro8` | Arduino Pro Mini 3.3V | 10144 | Arduino Pro | 0.85 | fuzzy |
| `arduino_uno` | Arduino Uno | 0 | Arduino Uno | 1.00 | alias |
| `arduino_yun` | Arduino Yùn | 10583 | Arduino Yun | 1.00 | fuzzy |
| `attiny85` | ATtiny85-20PU | 10112 | attiny85 | 1.00 | fuzzy |
| `esp32` | ESP32 | 28 | ESP32 DevKit V1 | 1.00 | alias |
| `esp32-devkit-c` | ESP32-DevKitC | 28 | ESP32 DevKit V1 | 1.00 | alias |
| `esp8266` | ESP8266 | 10694 | Adafruit HUZZAH ESP8266 Breakout | 0.85 | fuzzy |
| `franzininho_DIY` | Franzininho DIY | 29 | Franzininho | 1.00 | alias |
| `teensy2` | Teensy 2.0 | 10534 | Teensy++ 2.0 | 1.00 | fuzzy |
| `teensy2pp` | Teensy++ 2.0 | 10534 | Teensy++ 2.0 | 1.00 | fuzzy |

## Correspondances faibles (à valider)

| boardId Blockly | Nom Blockly | Id HackCable | Nom HackCable | Score |
| --- | --- | ---: | --- | ---: |
| `pi-pico-w` | Raspberry Pi Pico W | 10388 | Raspberry Pi 3 | 0.40 |
| `st-nucleo-c031c6` | STM32 NUCLEO-C031C6 | 10499 | STM32 Nucleo boards | 0.50 |
| `st-nucleo-l031k6` | STM32 NUCLEO-L031K6 | 10499 | STM32 Nucleo boards | 0.50 |

## Cartes Blockly sans équivalent fiable dans HackCable

| boardId | Nom | Raison / action |
| --- | --- | --- |
| `arduino_atmegang` | Arduino NG | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `arduino_bt` | Arduino BT | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `arduino_diecimila` | Arduino Duemilanove/Diecemila | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `arduino_fio` | Arduino Fio | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `arduino_gemma` | Arduino Gemma | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `arduino_leonardo` | Arduino Leonardo | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `arduino_micro` | Arduino Micro | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `arduino_mini` | Arduino Mini | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `arduino_robotControl` | Arduino Robot - Control | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `arduino_robotMotor` | Arduino Robot - Motor | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `dagu_rs027` | Dagu RS027 | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `dagu_rs040` | Dagu RS040 | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `dfrobot_romeo` | RoMeo v2 | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `dfrobot_romeo_ble` | RoMeo BLE | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `esp32-2432s028r` | ESP32-2432S028R | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `esp32-c3-devkitm-1` | ESP32-C3-DevKitM-1 | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `esp32-c6-devkitc-1` | ESP32-C6-DevKitC-1 | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `esp32-h2-devkitm-1` | ESP32-H2-DevKitM-1 | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `esp32-m5-core-s3` | M5Stack CoreS3 | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `esp32-s2-devkitm-1` | ESP32-S2-DevKitM-1 | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `esp32-s3-box-3` | ESP32-S3-BOX-3 | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `esp32-s3-devkitc-1` | ESP32-S3-DevKitC-1 | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `esp32-xiao-c3` | Seeed XIAO ESP32-C3 | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `esp32-xiao-c6` | Seeed XIAO ESP32-C6 | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `esp32-xiao-s3` | Seeed XIAO ESP32-S3 | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `franzininho_wifi` | Franzininho WiFi (ESP32-S2) | Franzininho WiFi (ESP32-S2) — HackCable n’a que Franzininho ATtiny85 (id 29) ; mapper vers esp32 DevKit ou accepter l’écart |
| `lilypad` | LilyPad Arduino | Chercher pièce Fritzing « LilyPad Arduino » (éviter faux positifs type vibe motor) |
| `LilyPadUSB` | LilyPad Arduino USB | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `makeblock_mcore` | Makeblock mCore for mBot | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `makeblock_megaPi` | Makeblock MegaPi | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `makeblock_orion` | Makeblock Me Orion | Aucun composant MCU HackCable proche (source externe non modifiable) |
| `pi-pico` | Raspberry Pi Pico | Nano RP2040 Connect (HackCable id 30) ≠ Pico pur — alias host possible vers id 30 ou pièce Fritzing Pico |

## MCU HackCable sans boardId Blockly dédié

| Id | Nom | Source | Clé | Action côté blocs |
| ---: | --- | --- | --- | --- |
| 30 | Nano RP2040 Connect | wokwi | `nanoRp2040` | Ajouter boardId ou alias de résolution si la carte doit être sélectionnable |
| 10110 | ATMEGA32U4 | fritzing | `ATmega32U4_8ccac0f2d3ec46a8b70512c3cbe9812d_2` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10111 | ATmega644 | fritzing | `8606aaeac6ae43adf3f4ee2ce89b9d0b` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10113 | Adafruit Atmega32u4 Breakout Board | fritzing | `Adafruit_Atmega32u4_Breakout` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10115 | Amica NodeMCU DEVKIT 1.0 | fritzing | `Amica_NodeMCU_DEVKIT_1.0` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10132 | Arduino Sensor Shield v5.0 | fritzing | `Arduino-Sensor-Shield-v5_1` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10133 | Arduino NANO RP2040 CONNECT with headers | fritzing | `02_Arduino-nano-rp2040-tht_1` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10135 | Arduino Mega ADK (Rev3) | fritzing | `Arduino_ADK_MEGA_2560-Rev3(fix)` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10136 | Arduino Mega ADK (Rev3) | fritzing | `Arduino_ADK_MEGA_2560-Rev3(iscp)` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10143 | Arduino Motor Shield (Rev3) | fritzing | `Arduino Motor Shield rev3` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10147 | BASIC Stamp 1 | fritzing | `c624c0ff7a2eb1ca7994123ee87f58fb` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10148 | BASIC Stamp 2 sx | fritzing | `760832bc79fe1f34e99f420ad872a0b8` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10149 | BASIC Stamp 2e | fritzing | `2d3cbb853835749c51cc0d6e4bfd2c90` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10150 | BASIC Stamp 2p24 | fritzing | `4d5dcc6408079f54cbda4d35e4d0b8fa` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10151 | BASIC Stamp 2p 40-Pin | fritzing | `5f7b51547fafb902305f5b3cbb81bb74` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10152 | BASIC Stamp 2pe | fritzing | `f0d627984e1614e5c1c797471f529619` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10153 | BASIC Stamp 2px24 | fritzing | `5cc9de9cdfa593d8e073514cde1c7c77` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10154 | BASIC Stamp 2sx | fritzing | `145b5412a0ffbe91a876166139419e15` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10206 | ESP8266 WiFi Module | fritzing | `ESP8266_7` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10207 | ESP8266 WiFi Module | fritzing | `ESP8266_module_antenna` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10209 | Espruino Pico | fritzing | `EspruinoPico` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10217 | STM32F40x | fritzing | `Frode_3fbd71bd2aded84aad94c91d960efcc1_1` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10223 | Gizwits WiFi Witty ESP-12F | fritzing | `Gizwits_WiFi_Witty_ESP_12F` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10233 | Heltec WiFi LoRa 32 V2 | fritzing | `Heltec_WiFi_LoRa_32_V2` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10234 | HiFive1 | fritzing | `HiFive1-v3_9a5f35647dae280cf5accd34fb5f0916_3` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10245 | CY8CKIT-062S2-AI | fritzing | `Infineon_CY8CKIT-062S2-AI` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10246 | CY8CPROTO-062-4343W | fritzing | `Infineon_CY8CPROTO-062-4343W` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10248 | KIT_XMC11_BOOT_001 | fritzing | `Infineon_KIT_XMC11_BOOT_001` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10249 | KIT_XMC14_2GO | fritzing | `KIT_XMC14_2GO` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10250 | INFINEON_KIT_XMC47_RELAX_V1 | fritzing | `INFINEON_KIT_XMC47_RELAX_V1` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10290 | Lilypad Vibe Motor | fritzing | `LilyPad Vibe Motor` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10301 | Meadow F7 Micro | fritzing | `Meadow_F7_1` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10304 | Micro Python pyboard | fritzing | `Micro-Python-pyboard-PYBv10b_fix` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10307 | Molex Picoblade Series Header | fritzing | `Molex-Picoblade-53261-0219_smd-2p-h` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10308 | Molex Picoblade Series Header | fritzing | `Molex-Picoblade-53261-0319_smd-3p-h` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10309 | Molex Picoblade Series Header | fritzing | `Molex-Picoblade-53261-0419_smd-4p-h` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10310 | Molex Picoblade Series Header | fritzing | `Molex-Picoblade-53261-0519_smd-5p-h` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10311 | Molex Picoblade Series Header | fritzing | `Molex-Picoblade-53261-0619_smd-6p-h` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10312 | Molex Picoblade Series Header | fritzing | `Molex-Picoblade-53261-0719_smd-7p-h` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10313 | Molex Picoblade Series Header | fritzing | `Molex-Picoblade-53261-0819_smd-8p-h` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10314 | Molex Picoblade Series Header | fritzing | `Molex-Picoblade-53398-0271_smd-2p-v` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10315 | Molex Picoblade Series Header | fritzing | `Molex-Picoblade-53398-0371_smd-3p-v` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10316 | Molex Picoblade Series Header | fritzing | `Molex-Picoblade-53398-0471_smd-4p-v` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10317 | Molex Picoblade Series Header | fritzing | `Molex-Picoblade-53398-0571_smd-5p-v` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10318 | Molex Picoblade Series Header | fritzing | `Molex-Picoblade-53398-0671_smd-6p-v` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10319 | Molex Picoblade Series Header | fritzing | `Molex-Picoblade-53398-0771_smd-7p-v` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10320 | Molex Picoblade Series Header | fritzing | `Molex-Picoblade-53398-0871_smd-8p-v` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10329 | Netduino | fritzing | `42D46DE18C0F4AD2B55547E24C93125A` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10330 | Netduino Mini | fritzing | `37E5C8D507334A9E94A6DE1EBB3D272F` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10331 | Netduino Plus | fritzing | `710CCDDF9B0340C2977584EE6F1F98F7` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10332 | Netduino Plus2 | fritzing | `Netduino_plus_2` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10343 | Photon | fritzing | `PHOTON_fix` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10344 | PICAXE-08 | fritzing | `RevEd_PICAXE_08` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10345 | PICAXE-08M | fritzing | `RevEd_PICAXE_08M` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10346 | PICAXE-14M | fritzing | `RevEd_PICAXE_14M` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10347 | PICAXE-18 | fritzing | `RevEd_PICAXE_18` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10348 | PICAXE-18A | fritzing | `RevEd_PICAXE_18A` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10349 | PICAXE-18M | fritzing | `RevEd_PICAXE_18M` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10350 | PICAXE-18X | fritzing | `RevEd_PICAXE_18X` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10351 | PICAXE-20M | fritzing | `RevEd_PICAXE_20M` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10352 | PICAXE-20X2 | fritzing | `RevEd_PICAXE_20X2` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10353 | PICAXE-28 | fritzing | `RevEd_PICAXE_28` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10354 | PICAXE-28A | fritzing | `RevEd_PICAXE_28A` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10355 | PICAXE-28X | fritzing | `RevEd_PICAXE_28X` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10356 | PICAXE-28X1 | fritzing | `RevEd_PICAXE_28X1` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10357 | PICAXE-28X2 | fritzing | `RevEd_PICAXE_28X2` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10358 | PICAXE-28X2-3V | fritzing | `RevEd_PICAXE_28X2_3V` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10359 | PICAXE-40X | fritzing | `RevEd_PICAXE_40X` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10360 | PICAXE-40X1 | fritzing | `RevEd_PICAXE_40X1` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10361 | PICAXE-40X2 | fritzing | `RevEd_PICAXE_40X2` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10362 | PICAXE-40X2-3V | fritzing | `RevEd_PICAXE_40X2_3V` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10363 | PIC 16F877A | fritzing | `83fdcaa81d3a1b40d252954136f96f24` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10366 | PocketBeagle | fritzing | `PocketBeagle` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10389 | Raspberry Pi 2 | fritzing | `Raspberry_Pi_2_v1.1` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10390 | Raspberry Pi A | fritzing | `Raspberry Pi A` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10391 | Raspberry Pi B rev1 | fritzing | `Raspberry Pi B(rev1)` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10392 | Raspberry Pi B rev2 | fritzing | `Raspberry Pi B(rev2)` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10393 | Raspberry Pi B+ | fritzing | `Raspberry Pi B+` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10394 | Raspberry Pi Zero | fritzing | `Raspberry_Pi_Zero_rev1.1` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10468 | atmega168 smd | fritzing | `C74DAFDC-B12B-4759-AC52-27344fdgsfA2C2209` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10496 | Spark Core (v1.0) | fritzing | `SPARKCORE_v1_fix` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10498 | STM32F103C8T6 blue mini board | fritzing | `STM32F103C8T6_blue_mini_db4c63b0e434949d3cc651e6f45c9298_3` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10500 | LinkIt ONE board | fritzing | `Linit_One_Board_94e356fb7a34b9386a6476cf67d34c6a_12` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10523 | TI Launchpad MSP430G2 | fritzing | `ti_launchpad-rev1.5` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10535 | Teensy 2.0 | fritzing | `a0bc75e3536cc51ac28b344cead00745` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10536 | Teensy 3.0 | fritzing | `Teensy3.0+pads` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10537 | Teensy 3.0 | fritzing | `Teensy3.0` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10550 | WeIO | fritzing | `FINALWEIO_ff7656622014dbb325626f2fefde52eb_1` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10554 | WeMos D1 Mini Micro SD Shield | fritzing | `WeMos_D1_Mini_Micro_SD_Shield_no_headers` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10565 | Wiring S | fritzing | `b7c86ac27f1d86eafa64253206dff603` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10574 | Arduino Intel Galileo Shield/2 PCB | fritzing | `pcb-arduino-intel-galileo-half-pcb` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10575 | Arduino Intel Galileo Shield PCB | fritzing | `pcb-arduino-intel-galileo-pcb` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10576 | Arduino Mega Shield PCB | fritzing | `one_layer_Arduino_Mega_R3_PCB` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10577 | Arduino Mega Shield PCB | fritzing | `Arduino_Mega_Rev3_PCB` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10578 | Arduino Shield PCB | fritzing | `423120090505` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10579 | Arduino Shield PCB | fritzing | `pcb-arduino-r3-shield` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10580 | Arduino R4 Shield PCB | fritzing | `pcb-arduino-r4wifi-shield` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10582 | Arduino Uno (Rev3) | fritzing | `arduino_Uno_Rev3(fix)` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10584 | Arduino Mega Sensor Shield v2.0 | fritzing | `arduino_mega_sensor_shield_v20_bd1049fc611e766457ee7b1378778293_10` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10585 | Arduino Uno (Rev3) - ICSP | fritzing | `arduino_uno(rev3)-icsp_only` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10586 | Arduino Uno (Rev3) - ICSP | fritzing | `arduino_uno(rev3)-icsp` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10598 | atmega168 | fritzing | `8e4b4f3e54f56b3f712afc6a8e6a8a71` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10599 | ATmega328 | fritzing | `atmega328-tqfp` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10600 | atmega328 | fritzing | `8e4b4f3e54f56b3f712afc6a8e6a8a71328` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10604 | Bare Conductive Touch Board | fritzing | `bareconductive_touchboard` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10613 | Blend Micro v1.0 | fritzing | `Blend_Micro_1.0` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10640 | mbed | fritzing | `346b613c666d64fc5ac622407ace7130` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10641 | Modified Pico | fritzing | `0d68adbdf34156383180850897173015` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10642 | Parallax Propeller D40 | fritzing | `d30f97b6fbe1asdad59ea7f0d636a7a` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10643 | Wiring | fritzing | `2c9d427b475ef8d07dc752a4362af0ae` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10644 | Wiring Mini | fritzing | `9801da71ed31be24b64d311bc9a1b0b0` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10654 | dquidio board | fritzing | `dquidio` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10655 | dquidio_GPRS board | fritzing | `dquidio_GPRS` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10662 | Electron | fritzing | `electron_board` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10673 | GogoBoard 4.0 | fritzing | `c4256c251d53ee723058f86aa6d016a2` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10703 | Intel Galileo | fritzing | `intel-arduino_galileo-(simple)` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10704 | Intel Galileo | fritzing | `intel-arduino_galileo` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10705 | Intel Galileo Gen2 | fritzing | `intel-arduino_galileo_gen2-(simple)` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10706 | Intel Galileo Gen2 | fritzing | `intel-arduino_galileo_gen2` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10708 | Intel Edison Arduinobreakout | fritzing | `intel_edison_arduinobreakout` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10726 | linino dogUSB | fritzing | `linino_dogUSB` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10727 | linino dogRJ45 | fritzing | `linino_dogrj45` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10728 | linino one | fritzing | `linino_one_rev1` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10756 | Mini-USB _B_ connector with 5th pin broken out. | fritzing | `micro-USB_b_horizontal` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10804 | Raspberry Pi 4B | fritzing | `raspberry-pi-4B_1` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10807 | RaspIO Duino | fritzing | `RaspIO_Duino` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10823 | Arch Pro V1.0 | fritzing | `arch_pro_v1` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10824 | Arch V1.1 | fritzing | `arch_v1.1` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 10834 | Seeeduino V3.0 | fritzing | `seeeduino_v3` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 11017 | SIM Socket | fritzing | `SparkFun-Connectors-SIMHOLDER-` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 11078 | ATMEGA128 | fritzing | `SparkFun-DigitalIC-ATMEGA128--SMD` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 11079 | ATMEGA128 | fritzing | `SparkFun-DigitalIC-ATMEGA128-_SMD` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 11080 | ATMEGA168 | fritzing | `SparkFun-DigitalIC-ATMEGA168-` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 11081 | ATMEGA168 | fritzing | `SparkFun-DigitalIC-ATMEGA168-MLF` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 11082 | ATMEGA2560 | fritzing | `SparkFun-DigitalIC-ATMEGA2560-AU` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 11083 | ATMEGA32U4 | fritzing | `SparkFun-DigitalIC-ATMEGA32U4-QFN` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 11084 | ATMEGA32U4 | fritzing | `SparkFun-DigitalIC-ATMEGA32U4-QFN2` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 11085 | ATMEGA8U2 | fritzing | `SparkFun-DigitalIC-ATMEGA8U2-AU` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 11086 | ATTINY13 | fritzing | `SparkFun-DigitalIC-ATTINY13-DIP` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 11087 | ATTINY13 | fritzing | `SparkFun-DigitalIC-ATTINY13-SOIC` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 11088 | ATTINY24 | fritzing | `SparkFun-DigitalIC-ATTINY24-QFN` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 11089 | ATTINY45 | fritzing | `SparkFun-DigitalIC-ATTINY45-` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 11090 | ATTINY45 | fritzing | `SparkFun-DigitalIC-ATTINY45-DIP8` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |
| 11748 | Teensy 3.1 | fritzing | `teensy_3.1` | Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique |

## Périphériques Wokwi ↔ blocs / keywords (indicatif)

| Id | Nom HackCable | Tokens blocs suggérés | Action |
| ---: | --- | --- | --- |
| 21 | Servo moteur | servo, servomotor | OK si keywords `servo` |
| 16 | DHT22 (T° et humidité) | dht, dht22, temperature | OK si keywords dht / température |
| 7 | Écran 2×16 caractères | lcd, lcd1602 | Vérifier blocs LCD Grove/seeed |
| 17 | HC-SR04 | ultrasonic, hcsr04 | Vérifier ultrason |
| 4 | Pixel | neopixel, ws2812 | Vérifier LED RGB adresseable |
| 50 | PCA9685 | pca9685, pwm | Pas de bloc dédié → keyword ou extension |
| 47 | MPU6050 | mpu6050, gyroscope | Vérifier IMU / seeed |
