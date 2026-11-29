"""Descriptive training arithmetic. No activation, recovery or growth estimates."""

from datetime import date, timedelta


def summarize(rows, sessions, catalog, groups, as_of=None):
    muscles = {
        g: {
            "direct_sets": 0,
            "indirect_sets": 0,
            "session_ids": set(),
            "days": set(),
            "last_trained": None,
        }
        for g in groups
    }
    exercises = {}
    periods = {"weekly": {}, "monthly": {}}
    active_days = set()
    active_sessions = set()
    for r in rows:
        day = r["day"]
        dt = date.fromisoformat(day)
        week = f"{dt.isocalendar().year}-W{dt.isocalendar().week:02d}"
        active_days.add(day)
        active_sessions.add(r["id"])
        exercise = catalog[r["exercise_id"]]
        primary = exercise["primary"]
        secondary = exercise["secondary"]
        volume = r["reps"] * r["load_kg"]
        for group in dict.fromkeys([primary, *secondary]):
            m = muscles[group]
            role = "direct_sets" if group == primary else "indirect_sets"
            m[role] += 1
            m["session_ids"].add(r["id"])
            m["days"].add(day)
            m["last_trained"] = max(m["last_trained"] or day, day)
        e = exercises.setdefault(
            r["exercise_id"],
            {
                "name": exercise["name"],
                "sets": 0,
                "reps": 0,
                "external_load_volume_kg": 0.0,
                "max_load_kg": 0.0,
                "max_reps": 0,
                "best_set_volume_kg": 0.0,
                "progression": {},
            },
        )
        e["sets"] += 1
        e["reps"] += r["reps"]
        e["external_load_volume_kg"] += volume
        e["max_load_kg"] = max(e["max_load_kg"], r["load_kg"])
        e["max_reps"] = max(e["max_reps"], r["reps"])
        e["best_set_volume_kg"] = max(e["best_set_volume_kg"], volume)
        p = e["progression"].setdefault(
            day,
            {
                "day": day,
                "sets": 0,
                "reps": 0,
                "external_load_volume_kg": 0.0,
                "max_load_kg": 0.0,
            },
        )
        p["sets"] += 1
        p["reps"] += r["reps"]
        p["external_load_volume_kg"] += volume
        p["max_load_kg"] = max(p["max_load_kg"], r["load_kg"])
        for kind, key in [("weekly", week), ("monthly", day[:7])]:
            p = periods[kind].setdefault(
                key,
                {
                    "period": key,
                    "completed_sets": 0,
                    "session_ids": set(),
                    "external_load_volume_kg": 0.0,
                    "muscles": {
                        g: {"direct_sets": 0, "indirect_sets": 0} for g in groups
                    },
                },
            )
            p["completed_sets"] += 1
            p["session_ids"].add(r["id"])
            p["external_load_volume_kg"] += volume
            for g in dict.fromkeys([primary, *secondary]):
                p["muscles"][g]["direct_sets" if g == primary else "indirect_sets"] += 1
    maximum = max((m["direct_sets"] for m in muscles.values()), default=0)
    for m in muscles.values():
        m["sessions"] = len(m.pop("session_ids"))
        m["training_days"] = len(m.pop("days"))
        m["heatmap_score"] = round(m["direct_sets"] / maximum * 100) if maximum else 0
    for e in exercises.values():
        e["progression"] = sorted(e["progression"].values(), key=lambda x: x["day"])
    for kind in periods:
        for p in periods[kind].values():
            p["sessions"] = len(p.pop("session_ids"))
        periods[kind] = sorted(periods[kind].values(), key=lambda x: x["period"])
    days = sorted(date.fromisoformat(d) for d in active_days)
    longest = run = 0
    previous = None
    for day in days:
        run = run + 1 if previous and day - previous == timedelta(days=1) else 1
        longest = max(longest, run)
        previous = day
    anchor = as_of or date.today()
    current = 0
    if anchor.isoformat() not in active_days:
        anchor -= timedelta(days=1)
    while anchor.isoformat() in active_days:
        current += 1
        anchor -= timedelta(days=1)
    planned = sum(s["planned_sets"] for s in sessions)
    # A plan is a snapshot; additions do not increase its original denominator.
    adherence_done = sum(
        min(
            s["planned_sets"],
            sum(
                1 for r in rows if r["id"] == s["id"] and r["planned_reps"] is not None
            ),
        )
        for s in sessions
    )
    return {
        "muscles": muscles,
        "exercises": exercises,
        "completed_sets": len(rows),
        "external_load_volume_kg": sum(
            e["external_load_volume_kg"] for e in exercises.values()
        ),
        "heatmap_basis": "relative direct completed-set count within selected period",
        **periods,
        "consistency": {
            "training_sessions": len(active_sessions),
            "active_days": len(active_days),
            "active_weeks": len(periods["weekly"]),
            "longest_day_streak": longest,
            "current_day_streak": current,
        },
        "adherence": {
            "planned_sets": planned,
            "completed_planned_sets": adherence_done,
            "percent": round(100 * adherence_done / planned, 1) if planned else None,
            "basis": "Completed planned sets / original planned sets in completed workouts; not calendar adherence",
        },
    }
