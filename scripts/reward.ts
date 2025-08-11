import * as fs from 'fs';
import leaderboardData from '../leaderboard.json';

interface LeaderboardEntry {
  rank: number;
  address: string;
  inviter?: string;
  totalPoints: string;
}

interface RewardEntry {
  rank: number;
  address: string;
  totalPoints: bigint;
  reward: number;
}

const TOTAL_REWARD_POOL = 20000; // $20,000
const MAX_REWARD_PER_PERSON = 2000; // $2,000

function calculateRewards(): RewardEntry[] {
  const leaderboard: LeaderboardEntry[] = leaderboardData.leaderboard;
  
  // Convert points to BigInt for precise calculations
  const entries = leaderboard.map(entry => ({
    rank: entry.rank,
    address: entry.address,
    totalPoints: BigInt(entry.totalPoints),
    reward: 0
  }));

  // Sort by rank to ensure correct order
  entries.sort((a, b) => a.rank - b.rank);

  // Step 1: Identify users who get max reward (top 2)
  const maxRewardUsers = entries.slice(0, 2);
  maxRewardUsers.forEach(user => {
    user.reward = MAX_REWARD_PER_PERSON;
  });

  // Step 2: Calculate remaining pool and points
  const remainingRewardPool = TOTAL_REWARD_POOL - (maxRewardUsers.length * MAX_REWARD_PER_PERSON);
  
  // Calculate total points of max reward users
  const maxRewardUsersPoints = maxRewardUsers.reduce((sum, user) => sum + user.totalPoints, BigInt(0));
  
  // Calculate total points of all users
  const totalPoints = entries.reduce((sum, user) => sum + user.totalPoints, BigInt(0));
  
  // Calculate remaining points for proportional distribution
  const remainingPoints = totalPoints - maxRewardUsersPoints;

  // Step 3: Distribute remaining reward proportionally to other users
  const otherUsers = entries.slice(2);
  otherUsers.forEach(user => {
    if (remainingPoints > 0) {
      const userRatio = Number(user.totalPoints) / Number(remainingPoints);
      user.reward = Math.round(remainingRewardPool * userRatio * 1000000) / 1000000; // Round to 6 decimal places
    }
  });

  return entries;
}

function main() {
  console.log('Calculating rewards...');
  
  const rewards = calculateRewards();
  
  // Display some statistics
  const totalDistributed = rewards.reduce((sum, entry) => sum + entry.reward, 0);
  console.log(`Total reward pool: $${TOTAL_REWARD_POOL}`);
  console.log(`Total distributed: $${totalDistributed.toFixed(6)}`);
  console.log(`Number of participants: ${rewards.length}`);
  
  // Show top 10 rewards
  console.log('\nTop 10 rewards:');
  rewards.slice(0, 10).forEach(entry => {
    console.log(`Rank ${entry.rank}: ${entry.address} - $${entry.reward.toFixed(6)} (${entry.totalPoints.toString()} points)`);
  });

  // Filter rewards > 0.1 tgUSD
  const filteredRewards = rewards.filter(entry => entry.reward > 0.1);
  const totalFilteredRewards = filteredRewards.reduce((sum, entry) => sum + entry.reward, 0);
  const remainingFromPool = TOTAL_REWARD_POOL - totalFilteredRewards;
  
  console.log(`\nFiltered rewards (> 0.1 tgUSD):`);
  console.log(`Total eligible users: ${filteredRewards.length}`);
  console.log(`Total filtered rewards: $${totalFilteredRewards.toFixed(6)}`);
  console.log(`Remaining from $20k pool: $${remainingFromPool.toFixed(6)}`);
  
  // Save to rewards.json
  const rewardsOutput = {
    calculatedAt: new Date().toISOString(),
    totalRewardPool: TOTAL_REWARD_POOL,
    maxRewardPerPerson: MAX_REWARD_PER_PERSON,
    totalDistributed: Math.round(totalDistributed * 1000000) / 1000000,
    totalEligibleUsers: filteredRewards.length,
    totalEligibleRewards: Math.round(totalFilteredRewards * 1000000) / 1000000,
    remainingFromPool: Math.round(remainingFromPool * 1000000) / 1000000,
    rewards: filteredRewards.map(entry => ({
      rank: entry.rank,
      address: entry.address,
      totalPoints: entry.totalPoints.toString(),
      reward: Math.round(entry.reward * 1000000) / 1000000
    }))
  };

  fs.writeFileSync('rewards.json', JSON.stringify(rewardsOutput, null, 2));
  console.log('\nRewards saved to rewards.json');
}

main()