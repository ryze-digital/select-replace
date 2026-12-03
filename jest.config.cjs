module.exports = {
    testEnvironment: "jsdom",
    transform: {},
    verbose: true,
    coverageReporters: ["text", "html", "clover"],
    reporters: ["default", "jest-junit"],
};
