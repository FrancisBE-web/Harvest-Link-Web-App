const roleScreen = document.querySelector("#role-screen");
const signupScreen = document.querySelector("#signup-screen");
const signupForm = document.querySelector("#signup-form");
const selectedRoleText = document.querySelector("#selected-role");
const signupMessage = document.querySelector("#signup-message");
const submitButton = signupForm.querySelector('button[type="submit"]');

let selectedRole = "";

document.querySelectorAll("[data-role]").forEach((button) => {
  button.addEventListener("click", () => {
    selectedRole = button.dataset.role;
    selectedRoleText.textContent = selectedRole === "SUPPLIER" ? "Supplier" : "Buyer";
    signupMessage.textContent = "";
    signupMessage.classList.remove("success");
    roleScreen.hidden = true;
    signupScreen.hidden = false;
    signupForm.elements.fullName.focus();
  });
});

document.querySelector("#back-button").addEventListener("click", () => {
  signupScreen.hidden = true;
  roleScreen.hidden = false;
  signupMessage.textContent = "";
});

document.querySelectorAll("[data-password-toggle]").forEach((button) => {
  button.addEventListener("click", () => {
    const input = button.previousElementSibling;
    const showPassword = input.type === "password";
    input.type = showPassword ? "text" : "password";
    button.textContent = showPassword ? "Hide" : "Show";
    button.setAttribute("aria-label", `${showPassword ? "Hide" : "Show"} password`);
  });
});

signupForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  signupMessage.classList.remove("success");

  const formData = new FormData(signupForm);
  const password = formData.get("password");
  if (password !== formData.get("confirmPassword")) {
    signupMessage.textContent = "Passwords do not match.";
    return;
  }

  const localPhoneNumber = String(formData.get("phoneNumber")).replace(/\D/g, "").replace(/^0/, "");
  const payload = {
    fullName: formData.get("fullName").trim(),
    phoneNumber: `+234${localPhoneNumber}`,
    password,
    role: selectedRole,
  };

  submitButton.disabled = true;
  submitButton.textContent = "Creating account...";
  signupMessage.textContent = "";

  try {
    const response = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Unable to create your account.");
    }

    signupMessage.textContent = "Your account has been created successfully.";
    signupMessage.classList.add("success");
    signupForm.reset();
  } catch (error) {
    signupMessage.textContent = error.message || "Unable to reach the server.";
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Continue";
  }
});
