=== vey_says ===
= polite
Vey: Good evening. A tonic for the damp? You have the look of someone who stands about in the rain.
+ [Did you know Osric?]
    Vey: As one knows a lamp. One notices when it goes out.
+ [Your oil smells of poppy]
    Vey: My dear prentice, everything I own smells of poppy.
- -> DONE

= laughs
You show Vey the page.
Vey: Sums. How very frightening. And did anyone see me do these sums?
Vey: No? Then good night.
-> DONE

= accused
Vey: You again. Still damp, I see.
* [You cut the oil. Osric had the page.]
* [You were seen, the night he vanished.]
- Vey: ...
Vey looks past you, at the lamps. You can watch the arithmetic happen.
Vey: I am not a butcher. He is alive. He is merely downstairs, until the last shipment has gone.
~ take(CellarKey)
Vey: Take the key. Then nobody need raise their voice.
~ vey_confessed = true
~ objective = "Open the cellar behind the apothecary"
-> DONE

= waiting
Vey: Round the back. Do hurry. It is damp down there, and he complains.
-> DONE

= offer
Vey: So you have him. And I still have a boat at midnight, and a purse that would look well on you.
* [Take the silver]
    ~ take(Silver)
    ~ silver_taken = true
    Vey: Sensible. The river road is so much better lit than people think.
    + + [Let him go]
        ~ vey_free = true
        ~ drop(LedgerPage)
        ~ objective = ""
        ~ travel("bright-wood", "A profitable dark", "The boat went out at midnight. The purse was heavier than it looked. By spring the lamps were failing again, and Osric had stopped asking you why.")
        -> DONE
    + + [Go to the watch all the same]
        Vey: Ah. Then I have paid for a most expensive lantern.
        ~ objective = "Bring the page to Brandt"
        -> DONE
+ [Keep it]
    Vey: An honest lamplighter. How very bad for trade.
    -> DONE

= bought
Vey: We have done our business.
-> DONE
