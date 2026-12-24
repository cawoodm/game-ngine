=== vey_abroad_says ===
= host
Vey: Ah. My most expensive lantern. And in daylight! It does nothing for either of us.
~ field_met = true
* [You're growing poppies]
    Vey: One must have a garden. The country is so very quiet, and quiet people sleep badly.
* [You've stolen Maud's brook]
    Vey: Borrowed. It goes past her door for years without anyone thanking it.
- Vey: There is oil in my shed. A good deal of it. Take a jar home, say the mill is finished, and there will be another purse at midsummer. You know how this goes. You are rather good at it.
* [Take the oil and go home]
    ~ finish("Paid twice", "The lamps burned blue that summer, and the whole ward slept. Osric slept longest. You keep the round alone now. You count the lamps out loud, as he did, so that somebody will hear if you ever stop.")
    -> DONE
* [I'm opening the dam]
    Vey: And what will you tell Osric, when he asks who let me go?
    You say you will tell him who let you go, and that it was you.
    Vey: How very bad for trade.
    He does not try to stop you. He looks at his poppies, and does the sums, and begins to look for his hat, which he is wearing.
    ~ may_open = true
    ~ objective = "Open the dam"
    -> DONE

= waiting
Vey: Do get on with it. I dislike a long goodbye.
-> DONE

= after
Vey: I shall go south, I think. Somewhere with no brooks and very few lamplighters.
-> DONE
