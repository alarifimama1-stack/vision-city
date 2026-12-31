document.addEventListener("DOMContentLoaded", () => {
  // التنقل السلس بين أقسام الموقع
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener("click", event => {
      const target = document.querySelector(link.getAttribute("href"));

      if (target) {
        event.preventDefault();
        target.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      }
    });
  });

  // تحديث حالة السيرفر
  const status = document.querySelector("#server-status");

  if (status) {
    status.textContent = "سيتم ربط حالة السيرفر قريباً";
  }

  // السنة الحالية في الفوتر
  const year = document.querySelector("#current-year");

  if (year) {
    year.textContent = new Date().getFullYear();
  }
});
