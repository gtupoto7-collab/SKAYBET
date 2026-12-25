function registerHealth(app) {
  app.get("/api/health", (req, res) => {
    res.status(200).json({
      ok: true,
      service: "SKAYBET",
      status: "running",
      timestamp: new Date().toISOString()
    });
  });
}

module.exports = { registerHealth };
