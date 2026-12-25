# The first trial, with people

You watch and you do not help. The moment when somebody stops is the result.

## Who

Invite five beginners and three working engineers. Across the eight, include at least:

- two people who use English as an additional language
- one person who uses a screen reader, and one who uses only the keyboard or large text
- two people who use only a phone
- one beginner who works with spreadsheets, and one who has never seen a table of data

One person can fill two lines. Pay for their time, for example with a gift card.

## Before you start

- They use the review version on their own device, with their own settings. The next section says how they open it.
- Say this: "We are testing the page, and not you. Please say aloud what you think. I will not help, because I want to see where the page fails. You can stop at any time."
- Ask before you record. Write no names. Delete a recording after two weeks.
- Start with an empty browser profile or a private window, so no old progress shows.

## How they open the review version

The branch has no web address of its own, and that keeps the public site safe. If you sit in the same room, your computer can serve it to their phones. Get the branch once:

```bash
git clone --depth 1 -b claude/first-release-pilot https://github.com/abidaziz1/data-engineering-prep.git dep-review
```

Start the server and leave the window open:

```bash
cd dep-review && python3 -m http.server 8000
```

On that computer, open `http://localhost:8000/?notrack=1`. On a phone in the same Wi-Fi, open `http://ADDRESS:8000/?notrack=1` and put the network address of the computer in place of ADDRESS. The network settings show it, for example `192.168.1.20`. `?notrack=1` keeps the trial out of your visitor numbers.

Do not send the files themselves. A page that is opened as a file cannot start the SQL engine, so your testers would only see the ready queries.

If someone is far away, you have two choices. Watch over a video call while they use your shared screen, which tells you less about their own device. Or give the branch a temporary address with a second free Vercel project. That is a change in your account, so it is your decision.

## Beginners, 25 minutes

| Minutes | You say | You note | Target |
| --- | --- | --- | --- |
| 1 | "A colleague says that a sales report is too high. Find a lesson about that." | The first click, the words they typed, the seconds until the lesson opens | 4 of 5 open the right lesson within 60 seconds |
| 10 | "Go on until the total is right." | The step and the second of each pause longer than 10 seconds. Did they type SQL or choose a ready query? | 4 of 5 fix the total within 10 minutes |
| 2 | "Close the page. What was wrong with the report?" | Their exact sentence | 4 of 5 say, without help, that one order was counted twice because it has two payments |
| 5 | "Open the page again and do the shipping task." | Did they find the way back? Right on the first attempt? | 3 of 5 solve it without a hint |
| 3 | "Which word did you not understand?" | Every word. Did they open "Words on this screen"? | A list, no target |
| 2 | "Would you want this in another language? Which one?" | The language | A list. It decides the first translation |

## Engineers, 30 minutes

| Minutes | You say | You note | Target |
| --- | --- | --- | --- |
| 2 | "You build pipelines. Find something here that is worth your time." | The entry they opened | 3 of 3 reach a failure within 2 minutes |
| 15 | "Order 1013 is paid, and its payment arrives tomorrow. Return sales and payments for each store." | Wrong attempts, the join they chose, the check they added | 2 of 3 pass all six versions of the tables |
| 8 | "The refresh is at 06:00. Which check stops it, and which one only sends a message? Defend it." | Their reasons. Does the lesson accept a sound answer that differs from ours? | 3 of 3 name the uniqueness check and a comparison with the register |
| 5 | "What is wrong, or missing?" | Every claim they doubt, with the lesson name at the foot of the page | A list. Check each claim before you add a course |

## One line for each stop

```text
person | device | screen (the text after "Lesson" at the foot) | second | what they did | what they said
```

Sort by screen. A screen where two people stop gets fixed first. A screen where one person stops gets a second look.

## After the trial

1. Fix the screens where two or more people stopped. Repeat with five new beginners.
2. If a target is missed, do not add a course yet.
3. Choose the first language from the answers. Translate the whole pilot: feedback, errors and words. Code, column names and commands stay in English. A second person who speaks the language reviews it.
