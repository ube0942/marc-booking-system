const db = require("../config/db");

// Simple keyword/FAQ engine — NOT an LLM integration, per the project
// spec ("just a simple FAQ/keyword-response assistant for now").
// Checked in order; first match wins.
const FAQ_RULES = [
    {
        keywords: ["book", "booking", "reserve"],
        reply:
            "You can start a booking from the Book tab — pick a service type, describe your project, and submit. An admin will review and confirm it."
    },
    {
        keywords: ["price", "cost", "estimate", "quote", "how much"],
        reply:
            "Pricing depends on area, design style, and complexity. Try the Estimate Tool on your Home tab for a quick range, or book a consultation for an exact quote."
    },
    {
        keywords: ["payment", "pay", "gcash", "reference"],
        reply:
            "Payments are made via GCash. Go to the Payments section, enter the amount and your GCash reference number, and submit — we'll verify it and update your status."
    },
    {
        keywords: ["schedule", "date", "consultation", "visit", "appointment"],
        reply:
            "You can pick a target date from the Schedule option on your booking. We'll confirm the exact time once an admin reviews it."
    },
    {
        keywords: ["track", "progress", "status", "update"],
        reply:
            "Project progress is on the Track tab — it shows your current stage (Initial Consultation → Design Proposal → Material Selection → Execution → Final Handover) and overall %."
    },
    {
        keywords: ["portfolio", "work", "project", "gallery"],
        reply:
            "You can browse our past projects under the Work tab for inspiration before booking."
    },
    {
        keywords: ["talk", "human", "admin", "agent", "someone", "representative"],
        reply:
            "I've flagged this thread for an admin to reply directly — you'll see their message here."
    },
    {
        keywords: ["hello", "hi", "hey"],
        reply: "Hi! I'm your MARC Interior Design assistant. I can help with bookings, pricing, payments, scheduling, or tracking — what do you need?"
    }
];

const FALLBACK_REPLY =
    "I can help with bookings, pricing, payments, scheduling, or tracking your project. Could you rephrase that, or would you like to talk to a consultant directly?";

function matchReply(text) {
    const lower = text.toLowerCase();
    const hit = FAQ_RULES.find((rule) =>
        rule.keywords.some((kw) => lower.includes(kw))
    );
    return hit ? hit.reply : FALLBACK_REPLY;
}

// POST /api/chat  { message }  (client, uses req.user.id)
// Saves the client's message + the assistant's auto-reply, returns both.
const sendMessage = (req, res) => {
    const { message } = req.body;
    const user_id = req.user.id;

    if (!message) {
        return res.status(400).json({ success: false, message: "message is required." });
    }

    db.query(
        "INSERT INTO messages (user_id, sender, message) VALUES (?, 'user', ?)",
        [user_id, message],
        (err) => {
            if (err) return res.status(500).json(err);

            const reply = matchReply(message);

            db.query(
                "INSERT INTO messages (user_id, sender, message) VALUES (?, 'assistant', ?)",
                [user_id, reply],
                (err2, result) => {
                    if (err2) return res.status(500).json(err2);

                    res.status(201).json({
                        success: true,
                        reply: {
                            id: result.insertId,
                            sender: "assistant",
                            message: reply
                        }
                    });
                }
            );
        }
    );
};

// GET /api/chat/me — the logged-in client's own FAQ-bot conversation.
const getMyMessages = (req, res) => {
    db.query(
        "SELECT * FROM messages WHERE user_id = ? ORDER BY id ASC",
        [req.user.id],
        (err, result) => {
            if (err) return res.status(500).json(err);
            res.json(result);
        }
    );
};

// GET /api/chat/:userId — admin reads any one client's full thread
// (their FAQ-bot messages plus any direct admin replies).
const getMessagesForAdmin = (req, res) => {
    db.query(
        "SELECT * FROM messages WHERE user_id = ? ORDER BY id ASC",
        [req.params.userId],
        (err, result) => {
            if (err) return res.status(500).json(err);
            res.json(result);
        }
    );
};

// POST /api/chat/:userId  { message }  (admin) — a real human reply,
// stored with sender='admin'. No auto-FAQ-reply triggered.
const sendMessageAsAdmin = (req, res) => {
    const { message } = req.body;
    const userId = req.params.userId;

    if (!message) {
        return res.status(400).json({ success: false, message: "message is required." });
    }

    db.query(
        "INSERT INTO messages (user_id, sender, message) VALUES (?, 'admin', ?)",
        [userId, message],
        (err, result) => {
            if (err) return res.status(500).json(err);

            db.query(
                "INSERT INTO notifications (user_id, title, message) VALUES (?, 'New message from support', ?)",
                [userId, message]
            );

            res.status(201).json({
                success: true,
                message: { id: result.insertId, sender: "admin", message }
            });
        }
    );
};

module.exports = {
    sendMessage,
    getMyMessages,
    getMessagesForAdmin,
    sendMessageAsAdmin
};
