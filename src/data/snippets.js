export const TRAINER_KIT_PRESETS = {
    st8051: [
        {
            id: 'st-counter',
            title: 'ST8051: Hex Up-Counter + RS232',
            desc: 'Counts 00-FF on ST8051-01 Display (P1) and sends bytes via SBUF/RS232.',
            code: `; ST8051-01 Trainer: Hex Counter on Display & RS232
ORG 2000H
    MOV SCON, #40H   ; UART Mode 1
    MOV TMOD, #20H   ; Timer 1 Mode 2
    MOV TH1, #0FDH   ; 9600 baud
    SETB TR1         ; Start Timer 1
    MOV A, #00H
    MOV R0, #00H
LOOP:
    MOV P1, A        ; Output count to Data Display
    MOV SBUF, A      ; Send byte via RS232
WAIT_TX:
    JNB TI, WAIT_TX  ; Wait for UART frame complete
    CLR TI           ; Clear TI flag
    INC A
    MOV R2, #04H
DLY:
    DJNZ R2, DLY
    SJMP LOOP
END`
        },
        {
            id: 'st-add',
            title: 'ST8051: 8-Bit Addition (25H + 1AH)',
            desc: 'Adds 25H + 1AH, stores 3FH at IRAM 30H and shows on P1 data display.',
            code: `; ST8051-01 Trainer: Add 25H + 1AH -> Store at 30H & P1
ORG 2000H
    MOV A, #25H
    MOV R1, #1AH
    ADD A, R1        ; A = 3FH
    MOV 30H, A       ; Save result in IRAM 30H
    MOV P1, A        ; Show 3F on right 2 digits
DONE:
    SJMP DONE
END`
        },
        {
            id: 'st-rotate',
            title: 'ST8051: Bit Shift & 6264 XRAM Write',
            desc: 'Shifts bit pattern on P1 and writes sequentially to external 6264 SRAM.',
            code: `; ST8051-01 Trainer: Shift Bit Pattern & Write 6264 RAM
ORG 2000H
    MOV DPTR, #2100H
    MOV A, #01H
NEXT:
    MOV P1, A
    MOVX @DPTR, A    ; Write to external 6264 SRAM
    INC DPTR
    RL A
    MOV R3, #03H
WAIT:
    DJNZ R3, WAIT
    SJMP NEXT
END`
        }
    ],
    at89s51: [
        {
            id: 'at-chaser',
            title: 'AT89S51: 8-LED Knight Rider + 7-Seg',
            desc: 'Chases 8 output LEDs on P1 while cycling 0-9 on 7-segment display (P0/P2).',
            code: `; AT89S51 Dev Board: LED Chaser on P1 + 7-Seg on P0
ORG 0000H
    MOV A, #01H
    MOV R1, #00H
    MOV DPTR, #SEGTBL
LOOP:
    MOV P1, A        ; Drive LED1..LED8
    PUSH ACC
    MOV A, R1
    MOVC A, @A+DPTR  ; Lookup 7-segment code
    MOV P0, A        ; Drive SEG1/SEG2 segments
    MOV P2, #03H     ; Enable both 7-seg digits
    POP ACC
    RL A
    INC R1
    CJNE R1, #10, CONT
    MOV R1, #00H
CONT:
    MOV R2, #04H
DLY:
    DJNZ R2, DLY
    SJMP LOOP
SEGTBL:
    DB 3FH, 06H, 5BH, 4FH, 66H, 6DH, 7DH, 07H, 7FH, 6FH
END`
        },
        {
            id: 'at-motor-buzz',
            title: 'AT89S51: L293D Motor + Buzzer Sequence',
            desc: 'Alternates L293D Motor CW/CCW on P2.4/P2.5, beeps piezo on P2.3, shows C/d on 7-seg.',
            code: `; AT89S51 Dev Board: L293D Motor CW/CCW & Buzzer (P2.3)
ORG 0000H
MAIN:
    MOV P1, #0FH     ; Lower 4 LEDs ON
    MOV P0, #39H     ; 'C' on 7-Segment (CW)
    MOV P2, #1BH     ; P2.4=1,P2.5=0 (Motor CW) + Buzzer ON
    MOV R2, #06H
D1:
    DJNZ R2, D1
    MOV P1, #0F0H    ; Upper 4 LEDs ON
    MOV P0, #5EH     ; 'd' on 7-Segment (CCW)
    MOV P2, #23H     ; P2.4=0,P2.5=1 (Motor CCW) + Buzzer OFF
    MOV R2, #06H
D2:
    DJNZ R2, D2
    SJMP MAIN
END`
        },
        {
            id: 'at-switches',
            title: 'AT89S51: 8 Switches (P3) -> 8 LEDs (P1)',
            desc: 'Reads tactile switches SW1-SW8 (P3 active-low) and mirrors to LED1-LED8 & 7-seg.',
            code: `; AT89S51 Dev Board: Read SW1..SW8 (P3) -> Mirror to LED1..LED8
; Press any tactile switch SW1-SW8 on the board!
ORG 0000H
READ:
    MOV A, P3        ; Read 8 switches (active low)
    CPL A            ; Invert so pressed switch lights LED
    MOV P1, A        ; Output to 8 Output LEDs
    MOV P0, A        ; Mirror pattern to 7-seg
    MOV P2, #03H
    SJMP READ
END`
        }
    ]
};

export const SNIPPET_CATEGORIES = [
    {
        name: "I/O & LEDs",
        items: [
            {
                id: 'blink',
                title: "Blink LED (P1.0)",
                desc: "Basic toggle of Port 1.0 with delay.",
                code: `ORG 0000H
    SJMP MAIN

MAIN:
    CPL P1.0        ; Toggle LED pin
    ACALL DELAY     ; Wait
    SJMP MAIN       ; Repeat forever

DELAY:
    MOV R0, #255    ; Outer loop
D1: MOV R1, #255    ; Inner loop
D2: DJNZ R1, D2     ; Dec inner
    DJNZ R0, D1     ; Dec outer
    RET
END`
            },
            {
                id: 'switch_read',
                title: "Read Switch",
                desc: "Copy status of Switch at P1.0 to LED at P2.0.",
                code: `ORG 0000H
LOOP:
    MOV C, P1.0     ; Read P1.0 into Carry
    MOV P2.0, C     ; Move Carry to P2.0
    SJMP LOOP       ; Continuous poll
END`
            },
            {
                id: 'walking_led',
                title: "Walking LEDs",
                desc: "Rotate a single ON bit across Port 1.",
                code: `ORG 0000H
    MOV A, #01H     ; Start with bit 0

LOOP:
    MOV P1, A       ; Output to Port 1
    RL A            ; Rotate Left
    ACALL DELAY
    SJMP LOOP

DELAY:
    MOV R0, #200
D1: MOV R1, #100
D2: DJNZ R1, D2
    DJNZ R0, D1
    RET
END`
            }
        ]
    },
    {
        name: "Serial & UART",
        items: [
            {
                id: 'serial_hello',
                title: "Serial TX (9600 Baud)",
                desc: "Transmit '8051!' via UART Mode 1 using Timer 1 (9600 bps @ 11.0592 MHz).",
                code: `ORG 0000H
    MOV TMOD, #20H  ; Timer 1 Mode 2 (auto-reload)
    MOV TH1, #0FDH  ; 9600 baud @ 11.0592 MHz
    MOV TL1, #0FDH  ; Preload TL1
    SETB TR1        ; Start Timer 1
    MOV SCON, #50H  ; Mode 1 (8-bit UART), REN=1

    MOV DPTR, #MSG
NEXT_CHAR:
    CLR A
    MOVC A, @A+DPTR
    JZ DONE
    MOV SBUF, A     ; Start serial transmission
WAIT_TX:
    JNB TI, WAIT_TX ; Wait for TX complete
    CLR TI          ; Clear TI flag
    INC DPTR
    SJMP NEXT_CHAR

DONE:
    SJMP $

MSG:
    DB '8051!', 0DH, 0AH, 0
END`
            },
            {
                id: 'serial_echo',
                title: "Serial Echo (RX -> TX)",
                desc: "Receive characters from Serial Monitor and echo them back in Mode 1.",
                code: `ORG 0000H
    MOV TMOD, #20H  ; Timer 1 Mode 2
    MOV TH1, #0FDH  ; 9600 baud
    MOV TL1, #0FDH
    SETB TR1        ; Start Timer 1
    MOV SCON, #50H  ; Mode 1, REN=1

ECHO_LOOP:
    JNB RI, ECHO_LOOP ; Wait for incoming byte
    MOV A, SBUF       ; Read RX SBUF
    CLR RI            ; Clear RI flag
    MOV SBUF, A       ; Echo byte to TX SBUF
WAIT_TX:
    JNB TI, WAIT_TX   ; Wait for TX complete
    CLR TI            ; Clear TI flag
    SJMP ECHO_LOOP
END`
            },
            {
                id: 'serial_irq',
                title: "Serial Interrupt (0023H)",
                desc: "Interrupt-driven UART echo using vector ORG 0023H (toggle P1.0 per byte).",
                code: `ORG 0000H
    LJMP MAIN

ORG 0023H           ; Serial Interrupt Vector
    LJMP SERIAL_ISR

ORG 0030H
MAIN:
    MOV TMOD, #20H  ; Timer 1 Mode 2
    MOV TH1, #0FDH  ; 9600 baud
    MOV TL1, #0FDH
    SETB TR1        ; Start Timer 1
    MOV SCON, #50H  ; Mode 1, REN=1
    MOV IE, #90H    ; EA=1, ES=1

    MOV SBUF, #'O'  ; Send initial greeting 'OK'
    LCALL WAIT_IDLE
IDLE:
    SJMP IDLE       ; Wait for RX interrupts

WAIT_IDLE:
    RET

SERIAL_ISR:
    JNB TI, CHECK_RX
    CLR TI          ; Clear TX flag in software
CHECK_RX:
    JNB RI, ISR_DONE
    MOV A, SBUF     ; Read received byte
    CLR RI          ; Clear RX flag in software
    CPL P1.0        ; Toggle LED on P1.0
    MOV SBUF, A     ; Echo byte back
ISR_DONE:
    RETI
END`
            }
        ]
    },
    {
        name: "Math & Logic",
        items: [
            {
                id: 'add_16',
                title: "16-bit Addition",
                desc: "Adds R0:R1 and R2:R3, stores in R4:R5.",
                code: `ORG 0000H
    ; Load sample values 1234H + 00FFH
    MOV R0, #12H    ; High byte 1
    MOV R1, #34H    ; Low byte 1
    MOV R2, #00H    ; High byte 2
    MOV R3, #0FFH   ; Low byte 2

    ; Add Low Bytes
    MOV A, R1
    ADD A, R3
    MOV R5, A       ; Store Low Result

    ; Add High Bytes with Carry
    MOV A, R0
    ADDC A, R2
    MOV R4, A       ; Store High Result

    SJMP $          ; Stop
END`
            },
            {
                id: 'mul_div',
                title: "Multiplication / Division",
                desc: "Demonstrates MUL AB and DIV AB.",
                code: `ORG 0000H
    MOV A, #05H
    MOV B, #03H
    
    MUL AB          ; A = 15 (0FH), B = 0
    MOV R0, A       ; Save result
    
    MOV A, #25      ; 25 decimal
    MOV B, #05H
    
    DIV AB          ; A = 5, B = 0 (Remainder)
    MOV R1, A       ; Save quotient
    
    SJMP $
END`
            },
            {
                id: 'logic_ops',
                title: "Logic Gates",
                desc: "AND, OR, XOR operations on Port 1.",
                code: `ORG 0000H
    MOV A, #0F0H    ; Mask Upper Nibble
    
    ANL P1, A       ; Bitwise AND
    ACALL DELAY
    
    ORL P1, #0FH    ; Bitwise OR
    ACALL DELAY
    
    XRL P1, #0FFH   ; Toggle all (XOR 1)
    
    SJMP $
    
DELAY: MOV R7, #10 : DJNZ R7, $ : RET
END`
            }
        ]
    },
    {
        name: "Memory & Stack",
        items: [
            {
                id: 'memmove',
                title: "Block Transfer",
                desc: "Moves 5 bytes from RAM 30H to 40H.",
                code: `ORG 0000H
    ; Setup Source Data
    MOV 30H, #0AAH
    MOV 31H, #0BBH
    
    MOV R0, #30H    ; Source Ptr
    MOV R1, #40H    ; Dest Ptr
    MOV R7, #05H    ; Count

COPY:
    MOV A, @R0      ; Read indirect
    MOV @R1, A      ; Write indirect
    INC R0
    INC R1
    DJNZ R7, COPY
    
    SJMP $
END`
            },
            {
                id: 'clear_ram',
                title: "Clear Memory",
                desc: "Zero out 10 bytes starting at 50H.",
                code: `ORG 0000H
    MOV R0, #50H    ; Start Address
    MOV R7, #10     ; Byte count

CLR_LOOP:
    MOV @R0, #00H   ; Clear
    INC R0
    DJNZ R7, CLR_LOOP
    
    SJMP $
END`
            },
            {
                id: 'stack_demo',
                title: "Stack Operations",
                desc: "Using PUSH and POP with Stack Pointer.",
                code: `ORG 0000H
    MOV SP, #60H    ; Move Stack to 60H
    
    MOV R0, #0AAH
    MOV R1, #0FFH
    
    PUSH 00H        ; Push R0 (Addr 00H)
    PUSH 01H        ; Push R1 (Addr 01H)
    
    CLR A
    MOV R0, A       ; Clear regs
    MOV R1, A
    
    POP 01H         ; Restore R1
    POP 00H         ; Restore R0
    
    SJMP $
END`
            }
        ]
    },
    {
        name: "Timing & Loops",
        items: [
            {
                id: 'square',
                title: "Square Wave (50%)",
                desc: "Generates square wave on P1.5.",
                code: `ORG 0000H
    CLR P1.5

LOOP:
    CPL P1.5        ; Toggle
    ACALL DELAY
    SJMP LOOP

DELAY:
    MOV R7, #50     ; Tune frequency
    DJNZ R7, $      ; Short wait
    RET
END`
            },
            {
                id: 'counter_bin',
                title: "8-bit Binary Counter",
                desc: "Count 00-FF on Port 2 LEDs.",
                code: `ORG 0000H
    MOV A, #00H

LOOP:
    MOV P2, A       ; Display
    ACALL DELAY
    INC A
    SJMP LOOP

DELAY:
    MOV R2, #50     ; Fast delay
    DJNZ R2, $
    RET
END`
            },
            {
                id: 'counter_bcd',
                title: "BCD Counter (0-9)",
                desc: "Counts 0-9 repeatedly on P1.",
                code: `ORG 0000H
    MOV R0, #00H

LOOP:
    MOV A, R0
    MOV P1, A
    ACALL DELAY
    
    INC R0
    CJNE R0, #10, LOOP ; Check if 10
    MOV R0, #00H       ; Reset
    SJMP LOOP

DELAY: MOV R7, #100 : DJNZ R7, $ : RET
END`
            }
        ]
    },
    {
        name: "Advanced",
        items: [
            {
                id: 'find_max',
                title: "Find Max Value",
                desc: "Find larger of R0 and R1.",
                code: `ORG 0000H
    MOV R0, #50H
    MOV R1, #30H
    
    MOV A, R0
    CLR C
    SUBB A, R1      ; A = R0 - R1
    JNC R0_BIGGER   ; No Borrow = R0 >= R1
    
    MOV A, R1       ; R1 is Max
    SJMP DONE

R0_BIGGER:
    MOV A, R0       ; R0 is Max

DONE:
    MOV P1, A       ; Show Max
    SJMP $
END`
            },
            {
                id: 'hex_asc',
                title: "Hex to ASCII",
                desc: "Convert hex nibble in A to ASCII char.",
                code: `ORG 0000H
    MOV A, #0BH     ; Value 'B' (11)
    
    ANL A, #0FH     ; Mask nibble
    CJNE A, #10, CHECK_NUM 

CHECK_NUM:
    JC IS_NUM       ; If < 10
    
    ADD A, #07H     ; Letter Offset
IS_NUM:
    ADD A, #30H     ; ASCII '0' base
    
    MOV P1, A       ; 'B' -> 42H ('B')
    SJMP $
END`
            },
            {
                id: 'factorial',
                title: "Factorial (N!)",
                desc: "Calculate 5! (120). Result in A.",
                code: `ORG 0000H
    MOV R0, #5      ; N = 5
    MOV A, #01H     ; Result = 1

FACT_LOOP:
    MOV B, R0       ; Load N
    MUL AB          ; A = A * N
    
    DJNZ R0, FACT_LOOP ; Dec N, Repeat
    
    MOV P1, A       ; Output 120 (78H)
    SJMP $
END`
            }
        ]
    },
    {
        name: "Trainer Kits",
        items: [
            ...TRAINER_KIT_PRESETS.st8051,
            ...TRAINER_KIT_PRESETS.at89s51,
        ]
    }
];

export const DEFAULT_CODE = SNIPPET_CATEGORIES[0]?.items[0]?.code || "";
