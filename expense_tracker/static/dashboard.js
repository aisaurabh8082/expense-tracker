
// ================= SAMPLE DATA =================

const monthlyBudget = 2500000; // Amount in paise

const transactions = [
    {
        type: "income",
        amount: 5000000,
        category: "Salary",
        date: "2026-12-01",
        description: "Monthly Salary"
    },
    {
        type: "expense",
        amount: 1000000,
        category: "Rent",
        date: "2026-12-02",
        description: "House Rent"
    },
    {
        type: "expense",
        amount: 400000,
        category: "Groceries",
        date: "2026-12-05",
        description: "Monthly Groceries"
    },
    {
        type: "expense",
        amount: 250000,
        category: "Transport",
        date: "2026-12-08",
        description: "Fuel"
    },
    {
        type: "expense",
        amount: 150000,
        category: "Health",
        date: "2026-12-10",
        description: "Medical Expenses"
    }
];

const categoryConfig = {
    Rent: {
        icon: "house",
        color: "#a5eff8"
    },
    Transport: {
        icon: "car",
        color: "#df9af5"
    },
    Health: {
        icon: "heart-pulse",
        color: "#d5fca3"
    },
    Groceries: {
        icon: "shopping-basket",
        color: "#e9bd72"
    },
    Salary: {
        icon: "wallet",
        color: "#45dfa0"
    },
    Shopping: {
        icon: "shopping-bag",
        color: "#f6a4a4"
    },
    Food: {
        icon: "utensils",
        color: "#f2c078"
    },
    Entertainment: {
        icon: "film",
        color: "#b8a5ff"
    },
    Other: {
        icon: "circle-dollar-sign",
        color: "#b5b5b5"
    }
};

let budgetChart;
let overviewChart;
let showAllTransactions = false;


// ================= FORMAT INDIAN CURRENCY =================

function formatCurrency(amountInPaise) {

    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    }).format(amountInPaise / 100);

}


// ================= CALCULATE DASHBOARD DATA =================

function calculateTotals() {

    let income = 0;
    let expenses = 0;

    const categories = {};

    transactions.forEach(transaction => {

        if (transaction.type === "income") {

            income += transaction.amount;

        } else {

            expenses += transaction.amount;

            categories[transaction.category] =
                (categories[transaction.category] || 0)
                + transaction.amount;

        }

    });

    return {
        income: income,
        expenses: expenses,
        balance: income - expenses,
        categories: categories
    };

}


// ================= UPDATE DASHBOARD CARDS =================

function updateDashboard() {

    const totals = calculateTotals();

    const budgetPercentage = Math.round(
        (totals.expenses / monthlyBudget) * 100
    );

    const remaining = monthlyBudget - totals.expenses;

    document.getElementById("totalBalance").textContent =
        formatCurrency(totals.balance);

    document.getElementById("walletBalance").textContent =
        formatCurrency(totals.balance);

    document.getElementById("totalIncome").textContent =
        "+" + formatCurrency(totals.income);

    document.getElementById("totalExpenses").textContent =
        "-" + formatCurrency(totals.expenses);

    document.getElementById("budgetPercentage").textContent =
        budgetPercentage + "%";

    document.getElementById("budgetSpent").textContent =
        formatCurrency(totals.expenses);

    const remainingElement =
        document.getElementById("remainingBudget");

    remainingElement.textContent = remaining >= 0
        ? formatCurrency(remaining) + " remaining"
        : formatCurrency(Math.abs(remaining)) + " over budget";

    remainingElement.className =
        remaining >= 0 ? "positive" : "negative";


    // Update category cards

    document.getElementById("rentAmount").textContent =
        formatCurrency(totals.categories.Rent || 0);

    document.getElementById("transportAmount").textContent =
        formatCurrency(totals.categories.Transport || 0);

    document.getElementById("healthAmount").textContent =
        formatCurrency(totals.categories.Health || 0);

    document.getElementById("groceriesAmount").textContent =
        formatCurrency(totals.categories.Groceries || 0);


    // Update charts and transactions

    updateBudgetChart(totals);
    updateOverviewChart(totals);
    renderTransactions();

}


// ================= BUDGET DOUGHNUT CHART =================

function updateBudgetChart(totals) {

    const labels = Object.keys(totals.categories);

    const values = Object.values(totals.categories)
        .map(amount => amount / 100);

    const colors = labels.map(category =>
        categoryConfig[category]?.color || "#b5b5b5"
    );

    const remaining = Math.max(
        monthlyBudget - totals.expenses,
        0
    );

    labels.push("Remaining Budget");
    values.push(remaining / 100);
    colors.push("#414141");

    if (budgetChart) {

        budgetChart.data.labels = labels;
        budgetChart.data.datasets[0].data = values;
        budgetChart.data.datasets[0].backgroundColor = colors;

        budgetChart.update();

        return;
    }

    const ctx = document.getElementById("budgetChart");

    budgetChart = new Chart(ctx, {

        type: "doughnut",

        data: {
            labels: labels,

            datasets: [{
                data: values,
                backgroundColor: colors,
                borderWidth: 4,
                borderColor: "#202020",
                borderRadius: 6,
                hoverOffset: 4
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "73%",

            plugins: {

                legend: {
                    display: false
                },

                tooltip: {
                    callbacks: {
                        label: context =>
                            context.label + ": " +
                            formatCurrency(context.raw * 100)
                    }
                }
            }
        }
    });

}


// ================= FINANCIAL OVERVIEW CHART =================

function updateOverviewChart(totals) {

    const incomeData = [
        40000,
        45000,
        38000,
        48000,
        42000,
        totals.income / 100
    ];

    const expenseData = [
        24000,
        28000,
        30000,
        20000,
        26000,
        totals.expenses / 100
    ];

    if (overviewChart) {

        overviewChart.data.datasets[0].data = incomeData;
        overviewChart.data.datasets[1].data = expenseData;
        overviewChart.data.datasets[2].data = incomeData;

        overviewChart.update();

        return;
    }

    const ctx = document.getElementById("overviewChart");

    overviewChart = new Chart(ctx, {

        type: "bar",

        data: {

            labels: [
                "Jul", "Aug", "Sep",
                "Oct", "Nov", "Dec"
            ],

            datasets: [

                {
                    label: "Income",
                    data: incomeData,

                    backgroundColor: "rgba(69, 223, 160, 0.55)",
                    borderRadius: 10,
                    maxBarThickness: 25,
                    order: 2
                },

                {
                    label: "Expenses",
                    data: expenseData,

                    backgroundColor: "rgba(223, 154, 245, 0.55)",
                    borderRadius: 10,
                    maxBarThickness: 25,
                    order: 2
                },

                {
                    type: "line",
                    label: "Income Trend",
                    data: incomeData,

                    borderColor: "#45dfa0",
                    backgroundColor: "rgba(69, 223, 160, 0.07)",

                    tension: 0.4,
                    borderWidth: 2,

                    pointRadius: 4,
                    pointBackgroundColor: "#45dfa0",

                    fill: true,
                    order: 1
                }

            ]
        },

        options: {

            responsive: true,
            maintainAspectRatio: false,

            interaction: {
                mode: "index",
                intersect: false
            },

            plugins: {

                legend: {

                    position: "top",
                    align: "end",

                    labels: {
                        color: "#cccccc",
                        usePointStyle: true,
                        pointStyle: "circle",

                        filter: item =>
                            item.text !== "Income Trend"
                    }
                },

                tooltip: {
                    callbacks: {
                        label: context =>
                            context.dataset.label + ": " +
                            formatCurrency(context.raw * 100)
                    }
                }
            },

            scales: {

                x: {
                    grid: {
                        display: false
                    },
                    ticks: {
                        color: "#a5a5a5"
                    }
                },

                y: {
                    beginAtZero: true,

                    grid: {
                        color: "#343434"
                    },

                    ticks: {
                        color: "#a5a5a5",

                        callback: value =>
                            "₹" + (value / 1000) + "k"
                    }
                }
            }
        }
    });

}


// ================= RENDER TRANSACTIONS =================

function renderTransactions() {

    const transactionList =
        document.getElementById("transactionList");

    transactionList.replaceChildren();

    const sortedTransactions = [...transactions].sort(
        (a, b) => b.date.localeCompare(a.date)
    );

    const visibleTransactions = showAllTransactions
        ? sortedTransactions
        : sortedTransactions.slice(0, 5);

    visibleTransactions.forEach(transaction => {

        const config = categoryConfig[transaction.category]
            || categoryConfig.Other;

        const isIncome = transaction.type === "income";

        const item = document.createElement("div");
        item.className = "transaction-item";


        // Transaction icon

        const iconContainer = document.createElement("div");

        iconContainer.className = "transaction-icon";
        iconContainer.style.backgroundColor = config.color;

        const icon = document.createElement("i");

        icon.setAttribute("data-lucide", config.icon);

        iconContainer.appendChild(icon);


        // Transaction details

        const details = document.createElement("div");
        details.className = "transaction-details";

        const title = document.createElement("h4");

        title.textContent =
            transaction.description || transaction.category;

        const date = document.createElement("p");

        date.textContent = new Date(
            transaction.date + "T00:00:00"
        ).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });

        details.append(title, date);


        // Transaction amount

        const amount = document.createElement("span");

        amount.className = "transaction-amount " +
            (isIncome ? "positive" : "negative");

        amount.textContent =
            (isIncome ? "+" : "-") +
            formatCurrency(transaction.amount);


        // Add transaction to list

        item.append(iconContainer, details, amount);

        transactionList.appendChild(item);

    });

    document.getElementById("showMoreButton").textContent =
        showAllTransactions ? "Show less" : "Show all";

    lucide.createIcons();

}


// ================= TRANSACTION MODAL =================

function openTransactionModal() {

    document.getElementById("transactionModal").showModal();

}

function closeTransactionModal() {

    document.getElementById("transactionModal").close();

}


// ================= DYNAMIC CATEGORY OPTIONS =================

function updateCategoryOptions() {

    const type =
        document.getElementById("transactionType").value;

    const categorySelect =
        document.getElementById("category");

    const expenseCategories = [
        "Rent",
        "Transport",
        "Health",
        "Groceries",
        "Shopping",
        "Food",
        "Entertainment",
        "Other"
    ];

    const incomeCategories = [
        "Salary",
        "Freelance",
        "Business",
        "Interest",
        "Other"
    ];

    const categories = type === "income"
        ? incomeCategories
        : expenseCategories;

    categorySelect.replaceChildren();

    categories.forEach(category => {

        const option = document.createElement("option");

        option.value = category;
        option.textContent = category;

        categorySelect.appendChild(option);

    });

}


// ================= SAVE TRANSACTION =================

document.getElementById("transactionForm")
    .addEventListener("submit", function (event) {

        event.preventDefault();

        const amount = Number(
            document.getElementById("amount").value
        );

        const amountInPaise = Math.round(amount * 100);

        if (
            !Number.isSafeInteger(amountInPaise) ||
            amountInPaise <= 0
        ) {
            alert("Please enter a valid amount.");
            return;
        }

        const transaction = {

            type: document.getElementById(
                "transactionType"
            ).value,

            amount: amountInPaise,

            category: document.getElementById(
                "category"
            ).value,

            date: document.getElementById(
                "transactionDate"
            ).value,

            paymentMethod: document.getElementById(
                "paymentMethod"
            ).value,

            description: document.getElementById(
                "description"
            ).value.trim()

        };

        transactions.push(transaction);

        updateDashboard();

        closeTransactionModal();

        this.reset();

        updateCategoryOptions();

        setDefaultDate();

    });


// ================= SHOW ALL TRANSACTIONS =================

document.getElementById("showMoreButton")
    .addEventListener("click", function () {

        showAllTransactions = !showAllTransactions;

        renderTransactions();

    });


// ================= CATEGORY CHANGE =================

document.getElementById("transactionType")
    .addEventListener("change", updateCategoryOptions);


// ================= DEFAULT DATE =================

function setDefaultDate() {

    // Fixed date for the December 2026 demo.

    document.getElementById("transactionDate").value =
        "2026-12-19";

}


// ================= INITIALIZE DASHBOARD =================

document.addEventListener("DOMContentLoaded", function () {

    lucide.createIcons();

    updateCategoryOptions();

    setDefaultDate();

    updateDashboard();

});
