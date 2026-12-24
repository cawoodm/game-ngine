=== street_lamp_says ===
= first
You trim the wick and touch your flame to it. It spits, thinks better of it, and burns.
The oil smells wrong. Thin, and sweet, like a sickroom.
-> DONE

= next
~ toast("{lamps_lit()} of {LAMPS} lamps burning")
-> DONE

= last
The last lamp catches. For the first time in three nights the ward has edges.
~ play("chapel_yard", "bell")
Up at the chapel gate, somebody shifts their boots.
{ state("iron_gate") == "closed":
    ~ objective = "Speak to the watchman at the chapel gate"
}
-> DONE

= burning
It burns low, but it burns.
-> DONE
