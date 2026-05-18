import 'dotenv/config'
import axios from "axios";
import * as cheerio from "cheerio";
import inquirer from "inquirer";
import { sendMessage } from "./telegramBot.js";
import fs from 'fs'
import logUpdate from 'log-update';

async function fetchTickets(URL) {
    const { data } = await axios.get(URL, {
        headers: {
            "User-Agent": "Mozilla/5.0",
        },
    });

    const $ = cheerio.load(data);

    const result = [];

    $("#tickets")
        .find(".row.text-center")
        .each((i, row) => {
            const date = $(row)
                .find(".title-day")
                .first()
                .text()
                .trim();

            if (!date) return;

            const buttons = [];

            $(row)
                .find("a.btn")
                .each((j, btn) => {
                    const text = $(btn)
                        .text()
                        .replace(/\s+/g, " ")
                        .trim();

                    const href = $(btn).attr("href");

                    const className =
                        $(btn).attr("class") || "";

                    const disabled =
                        className.includes("disabled") ||
                        href === "#" ||
                        !href;

                    buttons.push({
                        text,
                        href,
                        disabled,
                    });
                });

            result.push({
                date,
                buttons,
            });
        });

    return result;
}

async function chooseTarget(ticketData) {
    const { selectedDate } = await inquirer.prompt([
        {
            type: "rawlist",
            name: "selectedDate",
            message: "select date target",
            choices: ticketData.map((v) => ({
                name: v.date,
                value: v.date,
            }))
        },
    ]);

    const selectedDay = ticketData.find(
        (v) => v.date === selectedDate
    );

    const buttonList = selectedDay.buttons;

    const { selectedButton } = await inquirer.prompt([
        {
            type: "rawlist",
            name: "selectedButton",
            message: "select button target",
            choices: buttonList.map((v) => ({
                name: v.text,
                value: v.text,
            }))
        },
    ]);

    return {
        selectedDate,
        selectedButton,
    };
}

async function monitor(target, URL) {
    const {
        selectedDate,
        selectedButton,
    } = target;

    let totalRequest = 0;
    let lastStatus = "WAITING";

    while (true) {
        try {
            totalRequest++;

            const time = new Date().toLocaleTimeString();

            const ticketData = await fetchTickets(URL);

            const targetDay = ticketData.find(
                (v) => v.date === selectedDate
            );

            if (!targetDay) {
                lastStatus = "DATE NOT FOUND";

                logUpdate(`
========================================
TICKET MONITOR
========================================

TIME          : ${time}
TOTAL REQUEST : ${totalRequest}
STATUS        : ${lastStatus}

URL           : ${URL}

DATE          : ${selectedDate}
BUTTON        : ${selectedButton}

========================================
                `);

                continue;
            }

            const targetButton =
                targetDay.buttons.find(
                    (v) =>
                        v.text === selectedButton
                );

            if (!targetButton) {
                lastStatus = "BUTTON NOT FOUND";

                logUpdate(`
========================================
TICKET MONITOR
========================================

TIME          : ${time}
TOTAL REQUEST : ${totalRequest}
STATUS        : ${lastStatus}

URL           : ${URL}

DATE          : ${selectedDate}
BUTTON        : ${selectedButton}

========================================
                `);

                continue;
            }

            const isFound = !targetButton.disabled;

            lastStatus = isFound
                ? "LINK FOUND"
                : "WAITING";

            logUpdate(`
========================================
TICKET MONITOR
========================================

TIME          : ${time}
TOTAL REQUEST : ${totalRequest}
STATUS        : ${lastStatus}

URL           : ${URL}

DATE          : ${selectedDate}
BUTTON        : ${selectedButton}

TARGET TEXT   : ${targetButton.text}
TARGET HREF   : ${targetButton.href}
DISABLED      : ${targetButton.disabled}

========================================
            `);

            if (isFound) {
                const message =
                    `[ ${time} ] [FOUND]\n` +
                    `[ URL ]     ${URL}\n` +
                    `[ DATE ]    ${selectedDate}\n` +
                    `[ BUTTON ]  ${selectedButton}\n` +
                    `[ LINK ]    ${targetButton.href}`;

                await sendMessage(message);

                logUpdate.done();

                console.log(`
========================================
LINK FOUND
========================================

${targetButton.href}

========================================
                `);

                break;
            }
        } catch (error) {
            logUpdate(`
========================================
ERROR
========================================

${error.message}

========================================
            `);
        }

        await new Promise((r) =>
            setTimeout(r, 500)
        );
    }
}

(async () => {
    console.clear();

    if (!process.env.TELEGRAM_TOKEN_BOT) {
        return console.log(
            `need telegram token bot`
        );
    }
    if (!process.env.CHAT_ID) {
        return console.log(
            `need telegram token bot`
        );
    }

    const URL = fs
        .readFileSync('target.txt', 'utf-8')
        .trim();

    const ticketData = await fetchTickets(URL);

    const target = await chooseTarget(
        ticketData
    );

    await monitor(target, URL);
})();