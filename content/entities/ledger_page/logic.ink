LIST ledger_page_item = LedgerPage

=== ledger_page ===
= on_near
~ bark(self, "Something pale in the grass")
-> DONE

= on_interact
-> pick_up

= on_enter
-> pick_up

= pick_up
~ hide(self)
~ take(LedgerPage)
A page torn from a ledger, folded small and pushed under the stone.
"Lamp oil, 6 barrels. Drawn off, 4. Made up with poppy water." Osric has signed it, hard enough to tear the paper.
~ objective = "{pip_told:Confront Vey the apothecary|Find someone who saw what happened to Osric}"
-> DONE

= on_use
"Lamp oil, 6 barrels. Drawn off, 4. Made up with poppy water."
-> DONE
