const STARS_FOR_LEFT_THRESHOLD   = 0.6;
const STARS_FOR_LEFT_THRESHOLD_2 = 0.35;
const STARS_FOR_LEFT_THRESHOLD_3 = 0.1;
// Market rating: every customer leaves a 1–5★ review, and the rating is the average of the latest ones.

export const WINDOW = 20;
// Missing reviews count as 3★, so a new market starts at ★3.0 and one happy customer can't max it out.
const NEUTRAL = 3;

export function addReview(reviews: number[], stars: number)
{
    reviews.push(stars);

    if (reviews.length > WINDOW)
    {
        reviews.shift();
    }
}

export function ratingOf(reviews: readonly number[])
{
    const sum = reviews.reduce((total, radius) => total + radius, 0) + (WINDOW - reviews.length) * NEUTRAL;

    return Math.round(sum / WINDOW * 10) / 10;
}

// A better market draws more customers.
export const demandOf = (reviews: readonly number[]) => 0.6 + 0.2 * (ratingOf(reviews) - 1);

export function starsFor(left: number)
{
    {
        if (left >= STARS_FOR_LEFT_THRESHOLD)
        {
            return 5;
        }

        if (left >= STARS_FOR_LEFT_THRESHOLD_2)
        {
            return 4;
        }

        if (left > STARS_FOR_LEFT_THRESHOLD_3)
        {
            return 3;
        }

        return 2;
    }
}
