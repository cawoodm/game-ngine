=== pip_says ===
= hungry
Pip: {You're Osric's prentice. I know that lantern.|Still hungry. Still not talking.}
+ [Have you seen him?]
    Pip: Might have. Can't remember on an empty belly. Tobias at the inn throws out better than I've eaten all week.
+ [Leave him be]
    Pip: Mind the canal. It doesn't give things back.
- -> DONE

= fed
~ drop(Bread)
You hold out the loaf. It is gone before you have let go of it.
Pip: Three nights back. Osric had a man by the collar, right there by the apothecary's. Shouting about oil.
Pip: Tall hat, long green coat. You know who wears that.
* [Vey.]
    Pip: I never said a name. You did.
* [What happened then?]
    Pip: Two barrow men came round the back. Then nobody was shouting.
- ~ pip_told = true
~ objective = "Find proof of what Vey did to the oil"
Pip: Sister Agnes was at her window. She sees everything, that one. Past the gate.
-> DONE

= done
Pip: I told you and I'm not telling it twice. {osric_free: Glad you found him, though.}
-> DONE
