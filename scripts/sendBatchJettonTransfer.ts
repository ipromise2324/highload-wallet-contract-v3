import { beginCell, toNano, internal as internal_relaxed, Address, SendMode, OutActionSendMsg } from '@ton/core';
import { HighloadWalletV3 } from '../wrappers/HighloadWalletV3';
import { NetworkProvider } from '@ton/blueprint';
import { getRandomInt } from '../utils';
import { HighloadQueryId } from '../wrappers/HighloadQueryId';
import { DEFAULT_TIMEOUT, SUBWALLET_ID, maxShift } from '../tests/imports/const';
import { mnemonicToWalletKey } from 'ton-crypto';
import { JettonWallet } from '../wrappers/JettonWallet';

export async function run(provider: NetworkProvider) {
    // Load mnemonic from .env file
    const mnemonic = process.env.WALLET_MNEMONIC!.split(' ');
    const keyPair = await mnemonicToWalletKey(mnemonic);

    const highloadWalletV3Address = Address.parse('0QCg05dcxHO09Ydrw-yTuexzMUa8iJmYAO4eWmyqfgVnDZ_0');
    const hwUSDTWalletAddress = Address.parse('0QDLowH9GG1JKkBQ2m43rrQMW2Gf1M18mMD6DmW2Ig_082AE');
    const highloadWalletV3 = provider.open(HighloadWalletV3.createFromAddress(highloadWalletV3Address));

    const rndShift = getRandomInt(0, maxShift);
    const rndBitNum = getRandomInt(0, 1022);
    const queryId = HighloadQueryId.fromShiftAndBitNumber(BigInt(rndShift), BigInt(rndBitNum));

    // Define recipient addresses
    const recipientAddresses = [
        '0QBtvbUwvUMHWiYt85cqAjtMSTOoDCufuBEhh7m6czZTn0wF',
        '0QBpx40sN8FHZHf6aqPo6n8qwlLrS-sVrVbnYOvQsyM05Rxc',
    ];

    const msgCount = recipientAddresses.length;
    let outMsgs: OutActionSendMsg[] = new Array(msgCount);
    const forwardPayload = beginCell()
        .storeUint(0, 32)
        .storeStringTail('Test tgUSD sent — you can start testing the app now.')
        .endCell();
    const testUSDTAmount = 500n * 10n ** 6n;
    const testTONAmount = toNano('0.6');

    const transferBodies = recipientAddresses.map((addrStr) =>
        JettonWallet.transferMessage(
            testUSDTAmount,
            Address.parse(addrStr),
            highloadWalletV3Address,
            null,
            testTONAmount,
            forwardPayload,
        ),
    );

    for (let i = 0; i < msgCount; i++) {
        outMsgs[i] = {
            type: 'sendMsg',
            mode: SendMode.NONE,
            outMsg: internal_relaxed({
                to: hwUSDTWalletAddress,
                value: testTONAmount + toNano('0.1'),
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
