export const wallet = {
    money: 0,

    inFlight: 0,

    best: 0,

    bumpT: 0,
};

export function addMoney(value: number)
{
    wallet.money += value;
    wallet.bumpT = 0.12;

    if (wallet.money > wallet.best)
    {
        wallet.best = wallet.money;
    }
}
