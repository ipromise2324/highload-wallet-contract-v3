import { beginCell, toNano, internal as internal_relaxed, Address, SendMode, OutActionSendMsg } from '@ton/core';
import { HighloadWalletV3 } from '../wrappers/HighloadWalletV3';
import { NetworkProvider } from '@ton/blueprint';
import { getRandomInt } from '../utils';
import { HighloadQueryId } from '../wrappers/HighloadQueryId';
import { DEFAULT_TIMEOUT, SUBWALLET_ID, maxShift } from '../tests/imports/const';
import { mnemonicToWalletKey } from 'ton-crypto';
import { JettonWallet } from '../wrappers/JettonWallet';
import rewardsData from '../rewards.json';

export async function run(provider: NetworkProvider) {
    // Load mnemonic from .env file
    const mnemonic = process.env.WALLET_MNEMONIC!.split(' ');
    const keyPair = await mnemonicToWalletKey(mnemonic);

    const highloadWalletV3Address = Address.parse('EQC-LbAC_8Bp_PBFwckyzZeKrY6waVsHc5RmNh8Ykokem6q7');
    const hwTgUSDWalletAddress = Address.parse('EQCFlK1P9F2Bi0NEx02HYBWdJTJnVRCmgP_Tk_NK-4_kqp-d');
    const highloadWalletV3 = provider.open(HighloadWalletV3.createFromAddress(highloadWalletV3Address));

    const rndShift = getRandomInt(0, maxShift);
    const rndBitNum = getRandomInt(0, 1022);
    const queryId = HighloadQueryId.fromShiftAndBitNumber(BigInt(rndShift), BigInt(rndBitNum));

    // Get recipients from rewards.json
    const recipients = rewardsData.rewards.map(reward => ({
        address: reward.address,
        amount: BigInt(Math.round(reward.reward * 1000000)) // Convert to 6 decimals
    }));

    const msgCount = recipients.length;
    let outMsgs: OutActionSendMsg[] = new Array(msgCount);
    const forwardPayload = beginCell()
        .storeUint(0, 32)
        .storeStringTail('TeFi Alliance Rewards Distribution!')
        .endCell();
    const forwardAmount = 1n;

    console.log(`Preparing to send rewards to ${msgCount} recipients`);
    console.log(`Total reward pool: $${rewardsData.totalEligibleRewards}`);

    const transferBodies = recipients.map((recipient) =>
        JettonWallet.transferMessage(
            recipient.amount,
            Address.parse(recipient.address),
            highloadWalletV3Address,
            null,
            forwardAmount,
            forwardPayload,
        ),
    );

    for (let i = 0; i < msgCount; i++) {
        outMsgs[i] = {
            type: 'sendMsg',
            mode: SendMode.NONE,
            outMsg: internal_relaxed({
                to: hwTgUSDWalletAddress,
                value: forwardAmount + toNano('0.1'),
                body: transferBodies[i],
            }),
        };
    }

    let tryCount = 0;
    console.log('The message transmission will take some time. Please be patient and wait.');
    console.log('Sending batch...');
    while (true) {
        tryCount++;
        try {
            await highloadWalletV3.sendBatch(
                keyPair.secretKey,
                outMsgs,
                SUBWALLET_ID,
                queryId,
                DEFAULT_TIMEOUT,
                Math.floor(Date.now() / 1000) - 10,
            );
            console.log('Success at try:', tryCount);
            break;
        } catch (e) {
            // console.log(e);
            // Sleep for 1 second
            // await new Promise((resolve) => setTimeout(resolve, 300));
        }
    }
}
