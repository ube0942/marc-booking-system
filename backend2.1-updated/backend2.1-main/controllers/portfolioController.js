const db = require("../config/db");

// Get all portfolio items
const getPortfolio = (req, res) => {

    db.query(
        "SELECT * FROM portfolio",
        (err, result) => {

            if (err)
                return res.status(500).json(err);

            res.json(result);

        }
    );

};

// Add portfolio item
const addPortfolio = (req, res) => {

    const { title, description } = req.body;
    const image = req.file ? `/uploads/portfolio/${req.file.filename}` : req.body.image;

    db.query(
        "INSERT INTO portfolio(title, description, image) VALUES(?,?,?)",
        [title, description, image],
        (err, result) => {

            if (err)
                return res.status(500).json(err);

            res.json({
                success: true,
                message: "Portfolio added successfully.",
                portfolioId: result.insertId
            });

        }
    );

};

// Update portfolio item
const updatePortfolio = (req, res) => {

    const { id } = req.params;
    const { title, description } = req.body;
    const image = req.file ? `/uploads/portfolio/${req.file.filename}` : req.body.image;

    // COALESCE matters here specifically: the admin edit form doesn't
    // send an image field at all unless a new file is picked, which
    // meant every "just edit the title" save was silently wiping out
    // the existing image (image became undefined -> NULL).
    db.query(
        "UPDATE portfolio SET title=COALESCE(?,title), description=COALESCE(?,description), image=COALESCE(?,image) WHERE id=?",
        [title ?? null, description ?? null, image ?? null, id],
        (err) => {

            if (err)
                return res.status(500).json(err);

            res.json({
                success: true,
                message: "Portfolio updated successfully."
            });

        }
    );

};

// Delete portfolio item
const deletePortfolio = (req, res) => {

    const { id } = req.params;

    db.query(
        "DELETE FROM portfolio WHERE id=?",
        [id],
        (err) => {

            if (err)
                return res.status(500).json(err);

            res.json({
                success: true,
                message: "Portfolio deleted successfully."
            });

        }
    );

};

module.exports = {
    getPortfolio,
    addPortfolio,
    updatePortfolio,
    deletePortfolio
};