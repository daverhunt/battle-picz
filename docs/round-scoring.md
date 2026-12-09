# Pic Rivals scoring

Each player gets one Bomb, three Removes and two Reveals for the whole three-picture round. The allowance refreshes for the next round. Using all six boosts costs 875 points before per-picture score floors. Boosts cannot be purchased or carried forward.

| Part | Points per picture |
| --- | --- |
| Correct answer | 1,250 on the first try, 1,000 on the second, or 750 on the third |
| Time bonus | Up to 1,750. It decreases linearly to zero as the picture timer runs out. |
| Reveal bonus | Up to 2,000. It decreases as you use more of your tile allowance. |
| Boosts | Subtract 250 per Bomb, or 125 per Remove or Reveal, used on that picture. Bomb tiles do not use the ordinary tile allowance. |
| Unsolved picture | Zero for a skip, time-out or failed third guess. Boosts used still count against the round allowance. |

The three picture scores add up to your round score. In online play the timer is 120 seconds per picture. The normal game uses seven reveals on Easy, nine on Medium, and eleven on Hard.

For example, a first-try answer halfway through an online Easy picture, with three ordinary tile reveals and one Bomb, earns **3,378 points**. That is 1,250 for the answer plus 875 for time plus 1,503 for reveals, minus 250 for the Bomb. Using one Remove or Reveal instead would earn **3,503 points**.

For reference, the reveal bonus is `round(2000 × exp(−ordinary reveals ÷ (1.5 × allowance)))`. Each picture score has a floor of zero. The backend records boost use per player and picture, then applies the deduction to the validated base score when the round is submitted.

Already-submitted scores stay as recorded. Install the round-boost migration and deploy the updated frontend together because older clients use the legacy inventory RPCs.
