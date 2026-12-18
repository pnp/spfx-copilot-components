class PrintReporter {
  onTestResult(_test, result) {
    const rows = result.testResults || [];
    for (let index = 0; index < rows.length; index += 1) {
      const item = rows[index];
      const mark = item.status === "passed" ? "PASS" : "FAIL";
      const name = item.ancestorTitles.concat(item.title).join(" > ");
      process.stdout.write(`[test-name] ${mark} ${name}\n`);
    }
  }
}

module.exports = PrintReporter;
