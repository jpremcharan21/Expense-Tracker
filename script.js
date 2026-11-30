
// ===== GET HTML ELEMENTS =====
const form = document.getElementById("transaction-form");
const titleInput = document.getElementById("title");
const amountInput = document.getElementById("amount");
const typeInput = document.getElementById("type");
const categoryInput = document.getElementById("category");
const dateInput = document.getElementById("date");
const transactionList = document.getElementById("transaction-list");
const submitButton = document.getElementById("submit-button");
const chartCanvas = document.getElementById("expense-chart");

// ===== LOAD SAVED TRANSACTIONS =====
let transactions = JSON.parse(localStorage.getItem("transactions")) || [];
let editingId = null;

// Give older transactions a date if they don't have one
transactions = transactions.map(function(transaction) {
    if (!transaction.date) {
        transaction.date = new Date().toISOString().split("T")[0];
    }
    return transaction;
});

// ===== SET TODAY'S DATE =====
function getToday() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

dateInput.value = getToday();

// ===== FORMAT MONEY =====
function formatMoney(amount) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2
    }).format(amount);
}

// ===== SAVE DATA =====
function saveTransactions() {
    localStorage.setItem("transactions", JSON.stringify(transactions));
}

// ===== UPDATE DASHBOARD =====
function updateSummary() {
    let income = 0;
    let expense = 0;

    transactions.forEach(function(transaction) {
        if (transaction.type === "income") {
            income += Number(transaction.amount);
        } else {
            expense += Number(transaction.amount);
        }
    });

    const balance = income - expense;

    document.getElementById("balance").textContent = formatMoney(balance);
    document.getElementById("income").textContent = formatMoney(income);
    document.getElementById("expense").textContent = formatMoney(expense);
}

// ===== DISPLAY TRANSACTIONS =====
function displayTransactions() {
    transactionList.innerHTML = "";

    // Newest transactions first
    const sortedTransactions = [...transactions].sort(function(a, b) {
        return b.date.localeCompare(a.date) || b.id - a.id;
    });

    sortedTransactions.forEach(function(transaction) {
        const li = document.createElement("li");

        const details = document.createElement("div");

        const name = document.createElement("strong");
        name.textContent = transaction.title;

        const category = document.createElement("small");
        category.textContent =
            transaction.category + " • " + transaction.date;

        details.appendChild(name);
        details.appendChild(category);

        const rightSide = document.createElement("div");

        const amount = document.createElement("span");
        amount.textContent =
            (transaction.type === "income" ? "+ " : "- ") +
            formatMoney(transaction.amount);

        amount.style.color =
            transaction.type === "income" ? "#22c55e" : "#f87171";

        // EDIT BUTTON
        const editButton = document.createElement("button");
        editButton.textContent = "Edit";
        editButton.style.background = "#0ea5e9";

        editButton.addEventListener("click", function() {
            editTransaction(transaction.id);
        });

        // DELETE BUTTON
        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Delete";

        deleteButton.addEventListener("click", function() {
            deleteTransaction(transaction.id);
        });

        rightSide.appendChild(amount);
        rightSide.appendChild(editButton);
        rightSide.appendChild(deleteButton);

        li.appendChild(details);
        li.appendChild(rightSide);

        transactionList.appendChild(li);
    });

    updateSummary();
    drawExpenseChart();
}

// ===== ADD OR UPDATE TRANSACTION =====
form.addEventListener("submit", function(event) {
    event.preventDefault();

    const title = titleInput.value.trim();
    const amount = Number(amountInput.value);
    const type = typeInput.value;
    const category = categoryInput.value;
    const date = dateInput.value;

    if (
        title === "" ||
        !Number.isFinite(amount) ||
        amount <= 0 ||
        date === ""
    ) {
        alert("Please enter a valid name, amount and date.");
        return;
    }

    if (editingId !== null) {
        // Update existing transaction
        transactions = transactions.map(function(transaction) {
            if (transaction.id === editingId) {
                return {
                    ...transaction,
                    title: title,
                    amount: amount,
                    type: type,
                    category: category,
                    date: date
                };
            }
            return transaction;
        });

        editingId = null;
        submitButton.textContent = "Add Transaction";
    } else {
        // Create new transaction
        const transaction = {
            id: Date.now(),
            title: title,
            amount: amount,
            type: type,
            category: category,
            date: date
        };

        transactions.push(transaction);
    }

    saveTransactions();
    displayTransactions();

    form.reset();
    dateInput.value = getToday();
});

// ===== EDIT TRANSACTION =====
function editTransaction(id) {
    const transaction = transactions.find(function(item) {
        return item.id === id;
    });

    if (!transaction) return;

    titleInput.value = transaction.title;
    amountInput.value = transaction.amount;
    typeInput.value = transaction.type;
    categoryInput.value = transaction.category;
    dateInput.value = transaction.date;

    editingId = id;
    submitButton.textContent = "Update Transaction";

    titleInput.focus();
    form.scrollIntoView({ behavior: "smooth" });
}

// ===== DELETE TRANSACTION =====
function deleteTransaction(id) {
    if (!confirm("Are you sure you want to delete this transaction?")) {
        return;
    }

    transactions = transactions.filter(function(transaction) {
        return transaction.id !== id;
    });

    // If the transaction being edited is deleted, cancel editing
    if (editingId === id) {
        editingId = null;
        form.reset();
        dateInput.value = getToday();
        submitButton.textContent = "Add Transaction";
    }

    saveTransactions();
    displayTransactions();
}

// ===== MONTHLY EXPENSE CHART =====
function drawExpenseChart() {
    if (!chartCanvas) return;

    const ctx = chartCanvas.getContext("2d");
    const width = chartCanvas.clientWidth;
    const height = 300;

    if (width === 0) return;

    chartCanvas.width = width * 2;
    chartCanvas.height = height * 2;
    ctx.scale(2, 2);

    // Clear chart
    ctx.clearRect(0, 0, width, height);

    // Get last 6 months
    const months = [];

    for (let i = 5; i >= 0; i--) {
        const date = new Date();
        date.setDate(1);
        date.setMonth(date.getMonth() - i);

        months.push({
            label: date.toLocaleString("en-IN", { month: "short" }),
            year: date.getFullYear(),
            month: date.getMonth(),
            total: 0
        });
    }

    // Calculate expenses per month
    transactions.forEach(function(transaction) {
        if (transaction.type !== "expense" || !transaction.date) return;

        const transactionDate = new Date(transaction.date + "T00:00:00");

        months.forEach(function(month) {
            if (
                transactionDate.getMonth() === month.month &&
                transactionDate.getFullYear() === month.year
            ) {
                month.total += Number(transaction.amount);
            }
        });
    });

    const padding = { top: 20, bottom: 40, left: 15, right: 15 };
    const chartHeight = height - padding.top - padding.bottom;
    const maxValue = Math.max(...months.map(m => m.total), 1);
    const slotWidth = (width - padding.left - padding.right) / months.length;
    const barWidth = Math.min(35, slotWidth * 0.55);

    // Draw chart bars and month labels
    months.forEach(function(month, index) {
        const barHeight = (month.total / maxValue) * chartHeight;
        const x = padding.left + index * slotWidth + (slotWidth - barWidth) / 2;
        const y = padding.top + chartHeight - barHeight;

        // Bar
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, Math.max(barHeight, 2), 6);
        ctx.fill();

        // Month label
        ctx.fillStyle = "#cbd5e1";
        ctx.font = "12px Arial";
        ctx.textAlign = "center";
        ctx.fillText(month.label, x + barWidth / 2, height - 12);

        // Amount above bar
        if (month.total > 0) {
            ctx.fillStyle = "#f1f5f9";
            ctx.font = "11px Arial";
            ctx.fillText(
                Math.round(month.total).toString(),
                x + barWidth / 2,
                Math.max(y - 8, 12)
            );
        }
    });
}

// ===== START APP =====
saveTransactions();
displayTransactions();

// Redraw chart when browser size changes
window.addEventListener("resize", drawExpenseChart);
