import { Telegraf } from 'telegraf';
import 'dotenv/config';
const bot = new Telegraf(process.env.TELEGRAM_TOKEN_BOT);

export async function sendMessage(message) {
    let retryingCount = 1;
    const maxRetryingCount = 5;
    while (retryingCount <= maxRetryingCount) {
        try {
            const msg = await bot.telegram.sendMessage(process.env.CHAT_ID, message);
            console.log(
                `_______________________________________\nSEND MESSAGE LOG\nSUCCESS SEND MESSAGE:\n${msg.text}\n_______________________________________`
            );
            break;
        } catch (error) {
            retryingCount++;
            console.log(
                `Failed send message (${retryingCount}/${maxRetryingCount})`,
                error.message
            );
        }
    }
}