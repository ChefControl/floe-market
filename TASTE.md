# Code taste

How the owner wants code to look: **structure you can see, plain words, plain steps, nothing hidden.** Correct code that breaks these rules still isn't done.

```ts
const FREE_HOURS     = 2;
const PRICE_PER_HOUR = 5;

export function checkOut(car: Car)
{
    if (!car.isParked)
    {
        return;
    }

    const hours = hoursParked(car);
    const fee   = parkingFee(hours);

    charge(car.owner, fee);
    openGate();
}

function parkingFee(hours: number)
{
    if (hours < FREE_HOURS)
    {
        return 0;
    }

    return hours * PRICE_PER_HOUR;
}
```

## Where it applies

New files follow all of it. The files listed in `layout-later.json` keep their old layout for now: don't restyle them, and don't add to the list. Everything else here holds for new code in every file. **Checked** means `npm run check` fails on it. **Fixed** means `npm run fix` also does it for you.

## Layout (fixed)

- The opening brace of a function, `if`, `else`, loop, `switch` or class goes on its own line. Objects and types keep theirs on the same line.
- Every `if`, `else` and loop has braces, however short.
- Indent with 4 spaces.
- One value per line, each with its own `const`. Line up the equals signs of neighbouring lines, and the values of an object.
- An empty line around blocks and functions, and before `return`. Also put one between ideas, like paragraphs: that part is yours to judge.

## One job per function

Describe the function in one sentence without "and". If you can't, split it. The signs that are **checked**:

- More than 20 statements, or more than 15 paths through it.
- A true/false parameter that picks between two behaviours. Write two functions.
- A name that asks a question (`get…`, `is…`, `has…`, `count…`) on a function that changes something outside itself.
- A name with "And" in it, such as `saveAndClose`.

Split a job into a few named steps. The main function reads like a summary. Don't go on to one-line functions that only call each other.

## Reading

- **Plain whole words** for names: `distance`, not `d` or `distanceToTheCurrentTarget`. One-letter names are **checked**, apart from `x`, `y`, `z`, `i` and `j`.
- **Leave early.** Deal with what's missing first and return. No `else` after a `return` (**checked**).
- **Choose with `if` steps.** One simple `open ? 'Open' : 'Closed'` is fine. Stacked ones are **checked**.
- **Plain loops.** Chained list steps, such as `.filter(…).map(…)`, are **checked**.
- **Name numbers** at the top of the file. A number other than 0, 1 and 2 in a comparison is **checked**.
- **Label the details.** Above 3 parameters, take one object with a label for each. A bare `true` or `false` among other values needs a label too. Both are **checked**. Functions that run every frame may take more, because a labelled object would be made anew each time.
- **Big picture first.** The main function is at the top of the file, its details below. Write them as `function`s, which can be used before they appear.

## Comments

None, as a rule. Names carry the meaning. One short `//` line is welcome when the code looks wrong but has a reason, and it says why. Longer comments and commented-out code are **checked**.

## Smells

Copy-paste with small differences, code kept "just in case", a value nobody can explain, and a function that does something its name doesn't say. Fix them when you write them. If you find an old one, tell the owner instead of widening your change.
