=== poppies ===
= on_enter
{ state(self) == "tall" and not may_open:
    ~ bark("player", "{Poppies. Rows of them|That smell again|Mind the stems}")
}
-> DONE
