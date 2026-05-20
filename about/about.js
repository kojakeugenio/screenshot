document.addEventListener("DOMContentLoaded", () => {
  const navItems = document.querySelectorAll(".nav-item");
  const sections = document.querySelectorAll(".content-section");

  navItems.forEach(item => {
    item.addEventListener("click", (e) => {
      e.preventDefault();
      
      // Get target section id
      const targetId = item.getAttribute("href").substring(1);
      
      // Remove active from all nav items
      navItems.forEach(nav => nav.classList.remove("active"));
      // Add active to current nav item
      item.classList.add("active");
      
      // Remove active from all sections
      sections.forEach(section => section.classList.remove("active"));
      
      // Add active to target section
      const targetSection = document.getElementById(targetId);
      if (targetSection) {
        targetSection.classList.add("active");
      }
    });
  });
});
