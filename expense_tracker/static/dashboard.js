
// ================= INITIAL DATA =================

// All financial values are initially zero.
// Financial amounts are stored in paise in JavaScript.

let monthlyBudget = 0;
let monthlyExpenses = 0;
let transactions = [];

let budgetChart;
let overviewChart;

let showAllTransactions = false;
let showAllExpenseCategories = false;

let selectedDashboardMonth = getCurrentMonth();
let dashboardRequestId = 0;

// ================= CATEGORY CONFIGURATION =================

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


// ================= COMMON API REQUEST =================

async function apiRequest(url, method = "GET", body = null) {

    const options = {
        method: method,
        credentials: "same-origin",
        cache: "no-store",
        headers: {
            "Accept": "application/json"
        }
    };

    if (body !== null) {

        options.headers["Content-Type"] = "application/json";

        options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);

    if (response.status === 401) {

        window.location.href = "/login";

        throw new Error("Session expired. Please login again.");
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {

        throw new Error(
            data.error || "Something went wrong."
        );
    }

    return data;
}


// ================= LOAD DASHBOARD DATA =================

async function loadDashboardData() {

    const requestId = ++dashboardRequestId;
    const month = selectedDashboardMonth;

    const data = await apiRequest(
        `/api/dashboard?month=${encodeURIComponent(month)}`
    );

    // Ignore outdated responses when switching months quickly.
    if (requestId !== dashboardRequestId) {
        return;
    }

    // Convert API rupees into paise.
    monthlyBudget = Math.round(
        Number(data.monthly_budget || 0) * 100
    );

    monthlyExpenses = Math.round(
        Number(data.monthly_expenses || 0) * 100
    );

    transactions = (data.transactions || []).map(transaction => ({
        ...transaction,
        amount: Math.round(
            Number(transaction.amount) * 100
        )
    }));

    updateDashboard();
}


// ================= FORMAT INDIAN CURRENCY =================

function formatCurrency(amountInPaise) {

    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    }).format(amountInPaise / 100);
}


// ================= UPDATE HTML TEXT =================

function setText(id, value) {

    const element = document.getElementById(id);

    if (element) {

        element.textContent = value;
    }
}


// ================= GET CURRENT MONTH =================

function getCurrentMonth() {

    const today = new Date();

    const year = today.getFullYear();

    const month = String(
        today.getMonth() + 1
    ).padStart(2, "0");

    return `${year}-${month}`;
}


// ================= CALCULATE DASHBOARD TOTALS =================


// ================= CALCULATE DASHBOARD TOTALS =================

function calculateTotals() {

    let income = 0;
    let expenses = 0;

    const categories = Object.create(null);

    transactions.forEach(transaction => {

        if (transaction.type === "income") {

            income += transaction.amount;

        } else if (transaction.type === "expense") {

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


// ================= CALCULATE MONTHLY CATEGORIES =================

function calculateMonthlyCategories() {

    const categories = Object.create(null);

    transactions.forEach(transaction => {

        if (
            transaction.type === "expense" &&
            transaction.date?.startsWith(selectedDashboardMonth)
        ) {

            categories[transaction.category] =
                (categories[transaction.category] || 0)
                + transaction.amount;
        }
    });

    return categories;
}



// ================= CALCULATE MONTHLY CATEGORIES =================

function calculateMonthlyCategories() {

    const currentMonth = getCurrentMonth();

    const categories = Object.create(null);

    transactions.forEach(transaction => {

        if (
            transaction.type === "expense" &&
            transaction.date.startsWith(currentMonth)
        ) {

            categories[transaction.category] =
                (categories[transaction.category] || 0)
                + transaction.amount;
        }
    });

    return categories;
}


// ================= UPDATE DASHBOARD CARDS =================


// ================= DYNAMIC EXPENSE CATEGORIES =================


// ================= DYNAMIC EXPENSE CATEGORIES =================


function renderExpenseCategories() {

    console.log("Rendering expense categories");

    const categoryGrid =
        document.getElementById("expenseCategoryGrid");

    const emptyState =
        document.getElementById("expenseCategoryEmpty");

    const viewButton =
        document.getElementById("viewCategoriesButton");

    const viewButtonText =
        document.getElementById("viewCategoriesText");

    const categoryTitle =
        document.getElementById("expenseCategoryTitle");


    // Verify category grid exists.

    if (!categoryGrid) {
        console.error("Expense category grid not found.");
        return;
    }


    // Default expense categories.

    const defaultCategories = [
        "Rent",
        "Transport",
        "Health",
        "Groceries"
    ];


    // Get selected month's expenses.

    const monthlyCategories =
        calculateMonthlyCategories();


    // Sort actual expenses by highest amount.

    const sortedCategories = Object.entries(monthlyCategories)
        .filter(([category, amount]) => amount > 0)
        .sort((a, b) => b[1] - a[1]);


    // Always maintain at least four categories.

    for (const category of defaultCategories) {

        if (sortedCategories.length >= 4) {
            break;
        }

        const exists = sortedCategories.some(
            ([name]) => name === category
        );

        if (!exists) {

            sortedCategories.push([category, 0]);
        }
    }


    // Clear previously rendered cards.

    categoryGrid.replaceChildren();


    // Always display category grid.

    categoryGrid.hidden = false;
    categoryGrid.style.display = "grid";


    // Hide empty expense section.

    if (emptyState) {

        emptyState.hidden = true;
        emptyState.style.display = "none";
    }


    // Reset expanded state.

    if (sortedCategories.length <= 4) {

        showAllExpenseCategories = false;
    }


    // Show View All button only when required.

    if (viewButton) {

        viewButton.hidden =
            sortedCategories.length <= 4;

        viewButton.setAttribute(
            "aria-expanded",
            String(showAllExpenseCategories)
        );
    }


    // Update category section title.

    if (categoryTitle) {

        categoryTitle.textContent =
            showAllExpenseCategories
                ? "All Expense Categories"
                : "Top Expense Categories";
    }


    // Update View All button text.

    if (viewButtonText) {

        viewButtonText.textContent =
            showAllExpenseCategories
                ? "Show less"
                : `View all (${sortedCategories.length})`;
    }


    // Select visible categories.

    const visibleCategories =
        showAllExpenseCategories
            ? sortedCategories
            : sortedCategories.slice(0, 4);


    // Generate category cards.

    visibleCategories.forEach(([category, amount]) => {

        const config = categoryConfig[category] ||
            categoryConfig.Other || {
                icon: "wallet",
                color: "#b5b5b5"
            };


        // Create category card.

        const card = document.createElement("div");

        card.className =
            "category-card dynamic-category-card";

        card.style.backgroundColor = config.color;


        // Create icon container.

        const iconContainer =
            document.createElement("div");

        iconContainer.className = "category-icon";


        // Create category icon.

        const icon = document.createElement("i");

        icon.setAttribute("data-lucide", config.icon);

        iconContainer.appendChild(icon);


        // Create amount.

        const amountElement =
            document.createElement("h2");

        amountElement.textContent =
            formatCurrency(amount);


        // Create category name.

        const categoryName =
            document.createElement("p");

        categoryName.textContent = category;


        // Append elements.

        card.append(
            iconContainer,
            amountElement,
            categoryName
        );

        categoryGrid.appendChild(card);
    });


    // Refresh Lucide icons.

    if (typeof lucide !== "undefined") {

        lucide.createIcons();
    }
}



// ================= TOGGLE EXPENSE CATEGORIES =================

function toggleExpenseCategories() {

    showAllExpenseCategories =
        !showAllExpenseCategories;

    renderExpenseCategories();

}



// ================= UPDATE DASHBOARD =================

function updateDashboard() {

    const totals = calculateTotals();


    // Update total balance.

    setText(
        "totalBalance",
        formatCurrency(totals.balance)
    );

    setText(
        "walletBalance",
        formatCurrency(totals.balance)
    );


    // Update total income.

    setText(
        "totalIncome",
        totals.income > 0
            ? "+" + formatCurrency(totals.income)
            : formatCurrency(0)
    );


    // Update total expenses.

    setText(
        "totalExpenses",
        totals.expenses > 0
            ? "-" + formatCurrency(totals.expenses)
            : formatCurrency(0)
    );


    // Update professional budget card.

    updateBudgetCard();


    // Update category cards.

    renderExpenseCategories();


    // Update charts.

    updateBudgetChart();

    updateOverviewChart();


    // Update recent transactions.

    renderTransactions();
}



// ================= BUDGET DOUGHNUT CHART =================

function updateBudgetChart() {

    const ctx = document.getElementById("budgetChart");

    if (!ctx || typeof Chart === "undefined") {
        return;
    }

    const categories = calculateMonthlyCategories();

    const labels = Object.keys(categories);

    const values = Object.values(categories)
        .map(amount => amount / 100);

    const colors = labels.map(category =>
        categoryConfig[category]?.color || "#b5b5b5"
    );

    const remaining = Math.max(
        monthlyBudget - monthlyExpenses,
        0
    );


    // Show an empty grey ring when no data is available.

    const isEmpty =
        monthlyBudget === 0 && monthlyExpenses === 0;

    if (isEmpty) {

        labels.push("No data");

        // Visual placeholder only, not a financial value.
        values.push(1);

        colors.push("#414141");

    } else if (remaining > 0) {

        labels.push("Remaining Budget");

        values.push(remaining / 100);

        colors.push("#414141");
    }


    // Update existing chart.

    if (budgetChart) {

        budgetChart.data.labels = labels;

        budgetChart.data.datasets[0].data = values;

        budgetChart.data.datasets[0].backgroundColor =
            colors;

        budgetChart.update();

        return;
    }


    // Create budget chart.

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

                        label: context => {

                            if (context.label === "No data") {
                                return "No budget or expenses";
                            }

                            return context.label + ": " +
                                formatCurrency(
                                    context.raw * 100
                                );
                        }
                    }
                }
            }
        }
    });
}


// ================= GET LAST SIX MONTHS =================

function getLastSixMonths() {

    const months = [];

    const today = new Date();

    for (let i = 5; i >= 0; i--) {

        const monthDate = new Date(
            today.getFullYear(),
            today.getMonth() - i,
            1
        );

        const year = monthDate.getFullYear();

        const month = String(
            monthDate.getMonth() + 1
        ).padStart(2, "0");

        months.push({

            key: `${year}-${month}`,

            label: monthDate.toLocaleDateString(
                "en-IN",
                {
                    month: "short"
                }
            )
        });
    }

    return months;
}


// ================= CALCULATE MONTHLY FINANCIAL DATA =================

function calculateMonthlyFinancialData() {

    const totals = calculateTotals();

    const monthDate = new Date(
        `${selectedDashboardMonth}-01T00:00:00`
    );

    return {

        labels: [
            monthDate.toLocaleDateString("en-IN", {
                month: "short",
                year: "numeric"
            })
        ],

        incomeData: [totals.income / 100],

        expenseData: [totals.expenses / 100]
    };
}


// ================= FINANCIAL OVERVIEW CHART =================

function updateOverviewChart() {

    const ctx = document.getElementById("overviewChart");

    if (!ctx || typeof Chart === "undefined") {
        return;
    }

    const financialData =
        calculateMonthlyFinancialData();

    const labels = financialData.labels;

    const incomeData = financialData.incomeData;

    const expenseData = financialData.expenseData;


    // Update existing chart.

    if (overviewChart) {

        overviewChart.data.labels = labels;

        overviewChart.data.datasets[0].data =
            incomeData;

        overviewChart.data.datasets[1].data =
            expenseData;

        overviewChart.data.datasets[2].data =
            incomeData;

        overviewChart.update();

        return;
    }


    // Create financial overview chart.

    overviewChart = new Chart(ctx, {

        type: "bar",

        data: {

            labels: labels,

            datasets: [

                {
                    label: "Income",

                    data: incomeData,

                    backgroundColor:
                        "rgba(69, 223, 160, 0.55)",

                    borderRadius: 10,

                    maxBarThickness: 25,

                    order: 2
                },

                {
                    label: "Expenses",

                    data: expenseData,

                    backgroundColor:
                        "rgba(223, 154, 245, 0.55)",

                    borderRadius: 10,

                    maxBarThickness: 25,

                    order: 2
                },

                {
                    type: "line",

                    label: "Income Trend",

                    data: incomeData,

                    borderColor: "#45dfa0",

                    backgroundColor:
                        "rgba(69, 223, 160, 0.07)",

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
                            formatCurrency(
                                context.raw * 100
                            )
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

                    suggestedMax: 1000,

                    grid: {
                        color: "#343434"
                    },

                    ticks: {

                        color: "#a5a5a5",

                        callback: value => {

                            if (value >= 1000) {

                                return "₹" +
                                    (value / 1000) + "k";
                            }

                            return "₹" + value;
                        }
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

    const showMoreButton =
        document.getElementById("showMoreButton");

    if (!transactionList) {
        return;
    }

    transactionList.replaceChildren();


    // Display empty state.

    if (transactions.length === 0) {

        const emptyMessage =
            document.createElement("p");

        emptyMessage.textContent =
            "No transactions yet";

        emptyMessage.className = "empty-state";

        emptyMessage.style.textAlign = "center";

        emptyMessage.style.color = "#a5a5a5";

        emptyMessage.style.padding = "24px 0";

        transactionList.appendChild(emptyMessage);

        if (showMoreButton) {

            showMoreButton.style.display = "none";
        }

        return;
    }


    // Sort transactions by latest date.

    const sortedTransactions = [...transactions].sort(
        (a, b) =>
            b.date.localeCompare(a.date) ||
            Number(b.id || 0) - Number(a.id || 0)
    );

    const visibleTransactions = showAllTransactions
        ? sortedTransactions
        : sortedTransactions.slice(0, 5);


    // Create transaction items.

    visibleTransactions.forEach(transaction => {

        const config =
            categoryConfig[transaction.category]
            || categoryConfig.Other;

        const isIncome =
            transaction.type === "income";

        const item = document.createElement("div");

        item.className = "transaction-item";


        // Transaction icon.

        const iconContainer =
            document.createElement("div");

        iconContainer.className = "transaction-icon";

        iconContainer.style.backgroundColor =
            config.color;

        const icon = document.createElement("i");

        icon.setAttribute(
            "data-lucide",
            config.icon
        );

        iconContainer.appendChild(icon);


        // Transaction details.

        const details =
            document.createElement("div");

        details.className = "transaction-details";

        const title = document.createElement("h4");

        title.textContent =
            transaction.description ||
            transaction.category;

        const date = document.createElement("p");

        date.textContent = new Date(
            transaction.date + "T00:00:00"
        ).toLocaleDateString("en-IN", {

            day: "numeric",

            month: "short",

            year: "numeric"
        });

        details.append(title, date);


        // Transaction amount.

        const amount =
            document.createElement("span");

        amount.className =
            "transaction-amount " +
            (isIncome ? "positive" : "negative");

        amount.textContent =
            (isIncome ? "+" : "-") +
            formatCurrency(transaction.amount);


        // Add transaction to list.

        item.append(
            iconContainer,
            details,
            amount
        );

        transactionList.appendChild(item);
    });


    // Show all / Show less button.

    if (showMoreButton) {

        showMoreButton.style.display =
            transactions.length > 5 ? "" : "none";

        showMoreButton.textContent =
            showAllTransactions
                ? "Show less"
                : "Show all";
    }

    if (typeof lucide !== "undefined") {

        lucide.createIcons();
    }
}


// ================= TRANSACTION MODAL =================

function openTransactionModal() {

    document.getElementById(
        "transactionModal"
    ).showModal();
}


function closeTransactionModal() {

    document.getElementById(
        "transactionModal"
    ).close();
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

        const option =
            document.createElement("option");

        option.value = category;

        option.textContent = category;

        categorySelect.appendChild(option);
    });
}


// ================= VALIDATE AMOUNT =================

function isValidAmount(value) {

    const amount = Number(value);

    return /^\d+(\.\d{1,2})?$/.test(value) &&
        Number.isFinite(amount) &&
        amount > 0 &&
        amount <= 1000000000;
}


// ================= SAVE TRANSACTION =================

async function saveTransaction(event) {

    event.preventDefault();

    const form = event.currentTarget;

    const submitButton =
        form.querySelector('button[type="submit"]');

    const amount = document.getElementById(
        "amount"
    ).value.trim();


    // Validate transaction amount.

    if (!isValidAmount(amount)) {

        alert("Please enter a valid amount.");

        return;
    }


    // Prepare transaction payload.
    // Send rupees to Flask, not paise.

    const transaction = {

        type: document.getElementById(
            "transactionType"
        ).value,

        amount: amount,

        category: document.getElementById(
            "category"
        ).value,

        date: document.getElementById(
            "transactionDate"
        ).value,

        payment_method: document.getElementById(
            "paymentMethod"
        ).value,

        description: document.getElementById(
            "description"
        ).value.trim()
    };

    if (!transaction.date) {

        alert("Please select a transaction date.");

        return;
    }

    if (form.dataset.saving === "true") {
        return;
    }

    form.dataset.saving = "true";

    if (submitButton) {

        submitButton.disabled = true;
    }

    try {

        // Save transaction permanently in SQLite.

        await apiRequest(
            "/api/transactions",
            "POST",
            transaction
        );


        // Reset form after successful save.

        closeTransactionModal();

        form.reset();

        updateCategoryOptions();

        setDefaultDate();


        // Retrieve latest values from database.

        try {

            await loadDashboardData();

        } catch (error) {

            console.error(error);

            alert(
                "Transaction saved. Please refresh the dashboard."
            );
        }

    } catch (error) {

        console.error(
            "Unable to save transaction:",
            error
        );

        alert(error.message);

    } finally {

        form.dataset.saving = "false";

        if (submitButton) {

            submitButton.disabled = false;
        }
    }
}


// ================= SAVE MONTHLY BUDGET =================

async function saveBudget(amount) {

    await apiRequest(

        "/api/budget",

        "PUT",

        {
            amount: amount
        }
    );
}


// ================= EDIT MONTHLY BUDGET =================


// ================= BUDGET MODAL =================

let isSavingBudget = false;
let budgetToastTimer;


// Open budget modal

function editBudget() {

    if (isSavingBudget) {
        return;
    }

    const modal = document.getElementById("budgetModal");

    const budgetInput =
        document.getElementById("budgetInput");

    const isEditing = monthlyBudget > 0;


    // Update modal title.

    setText(
        "budgetModalTitle",
        isEditing
            ? "Edit Monthly Budget"
            : "Set Monthly Budget"
    );


    // Update save button text.

    setText(
        "budgetSaveButton",
        isEditing
            ? "Update Budget"
            : "Save Budget"
    );


    // Display current financial values.

    setText(
        "modalCurrentBudget",
        formatCurrency(monthlyBudget)
    );

    setText(
        "modalMonthlySpent",
        formatCurrency(monthlyExpenses)
    );


    // Populate existing budget when editing.

    budgetInput.value = isEditing
        ? monthlyBudget / 100
        : "";


    // Clear previous errors.

    hideBudgetError();


    // Update live preview.

    updateBudgetPreview();


    // Open centered modal.

    if (!modal.open) {

        modal.showModal();
    }

    budgetInput.focus();

    if (typeof lucide !== "undefined") {

        lucide.createIcons();
    }
}


// Close budget modal

function closeBudgetModal() {

    if (isSavingBudget) {
        return;
    }

    document.getElementById("budgetModal").close();

    hideBudgetError();
}


// ================= LIVE BUDGET PREVIEW =================

function updateBudgetPreview() {

    const input = document.getElementById("budgetInput");

    const preview =
        document.getElementById("budgetPreview");

    const progress =
        document.getElementById("previewProgress");

    const saveButton =
        document.getElementById("budgetSaveButton");


    const inputValue = input.value.trim();

    const valid = isValidAmount(inputValue);


    // Disable save button for invalid amounts.

    saveButton.disabled = !valid || isSavingBudget;


    // Handle empty or invalid input.

    if (!valid) {

        setText("previewRemaining", "₹0");

        setText(
            "previewUtilization",
            "Enter a valid budget amount"
        );

        progress.style.width = "0%";

        preview.classList.remove("over-budget");

        return;
    }


    // Convert rupees to paise for calculations.

    const newBudget = Math.round(
        Number(inputValue) * 100
    );

    const remaining = newBudget - monthlyExpenses;

    const percentage = Math.round(
        (monthlyExpenses / newBudget) * 100
    );


    // Update remaining budget.

    setText(
        "previewRemaining",
        formatCurrency(remaining)
    );


    // Update progress bar.

    progress.style.width =
        Math.min(percentage, 100) + "%";


    // Update utilization text.

    setText(
        "previewUtilization",
        percentage + "% budget utilized"
    );


    // Apply warning design when over budget.

    preview.classList.toggle(
        "over-budget",
        remaining < 0
    );

    hideBudgetError();
}


// ================= BUDGET VALIDATION ERROR =================

function showBudgetError(message) {

    const errorElement =
        document.getElementById("budgetError");

    errorElement.textContent = message;

    errorElement.hidden = false;
}


function hideBudgetError() {

    const errorElement =
        document.getElementById("budgetError");

    errorElement.textContent = "";

    errorElement.hidden = true;
}


// ================= SAVE BUDGET FORM =================

async function handleBudgetSubmit(event) {

    event.preventDefault();

    if (isSavingBudget) {
        return;
    }

    const amount = document.getElementById(
        "budgetInput"
    ).value.trim();

    const saveButton =
        document.getElementById("budgetSaveButton");

    const isEditing = monthlyBudget > 0;


    // Validate amount.

    if (!isValidAmount(amount)) {

        showBudgetError(
            "Please enter a valid budget amount."
        );

        return;
    }


    isSavingBudget = true;

    saveButton.disabled = true;

    saveButton.textContent = "Saving...";

    hideBudgetError();


    try {

        // Save budget permanently into SQLite.

        await saveBudget(amount);


        // Close modal after successful save.

        document.getElementById(
            "budgetModal"
        ).close();


        // Reload dashboard from database.

        try {

            await loadDashboardData();

            showBudgetToast(
                isEditing
                    ? "Budget updated successfully!"
                    : "Monthly budget created successfully!"
            );

        } catch (refreshError) {

            console.error(refreshError);

            showBudgetToast(
                "Budget saved. Please refresh the dashboard."
            );
        }

    } catch (error) {

        console.error(
            "Unable to save budget:",
            error
        );

        showBudgetError(error.message);

    } finally {

        isSavingBudget = false;

        saveButton.textContent =
            monthlyBudget > 0
                ? "Update Budget"
                : "Save Budget";

        updateBudgetPreview();
    }
}


// ================= SUCCESS NOTIFICATION =================

function showBudgetToast(message) {

    const toast =
        document.getElementById("budgetToast");

    setText(
        "budgetToastMessage",
        message
    );

    toast.classList.add("show");

    clearTimeout(budgetToastTimer);

    budgetToastTimer = setTimeout(() => {

        toast.classList.remove("show");

    }, 3500);
}



// ================= DEFAULT TRANSACTION DATE =================

function setDefaultDate() {

    const dateInput =
        document.getElementById("transactionDate");

    if (!dateInput) {
        return;
    }

    const today = new Date();

    const year = today.getFullYear();

    const month = String(
        today.getMonth() + 1
    ).padStart(2, "0");

    const day = String(
        today.getDate()
    ).padStart(2, "0");

    dateInput.value = `${year}-${month}-${day}`;
}


// ================= UPDATE BUDGET CARD =================

function updateBudgetCard() {

    const hasBudget = monthlyBudget > 0;

    const remaining = hasBudget
        ? monthlyBudget - monthlyExpenses
        : 0;

    const percentage = hasBudget
        ? Math.round(
            (monthlyExpenses / monthlyBudget) * 100
        )
        : 0;


    // Update financial values.

    setText(
        "monthlyBudget",
        formatCurrency(monthlyBudget)
    );

    setText(
        "budgetSpent",
        formatCurrency(monthlyExpenses)
    );

    setText(
        "budgetPercentage",
        percentage + "%"
    );

    setText(
        "remainingBudget",
        formatCurrency(remaining)
    );


    // Update button text.

    setText(
        "budgetButtonText",
        hasBudget
            ? "Edit Budget"
            : "Set Budget"
    );


    // Update remaining amount color.

    const remainingElement =
        document.getElementById("remainingBudget");

    remainingElement.className =
        remaining >= 0
            ? "positive"
            : "negative";


    // Update status banner.

    const banner =
        document.getElementById("budgetStatusBanner");

    let status;
    let message;
    let icon;


    if (!hasBudget) {

        status = "neutral";

        message =
            "Set a monthly budget to manage your expenses.";

        icon = "info";

    } else if (remaining < 0) {

        status = "danger";

        message =
            "You have exceeded your monthly budget by " +
            formatCurrency(Math.abs(remaining)) + ".";

        icon = "alert-circle";

    } else if (percentage >= 100) {

        status = "warning";

        message =
            "You have used your entire monthly budget.";

        icon = "alert-triangle";

    } else if (percentage >= 80) {

        status = "warning";

        message =
            "You are approaching your monthly budget limit.";

        icon = "alert-triangle";

    } else {

        status = "success";

        message =
            "You're within your monthly budget.";

        icon = "circle-check";
    }


    banner.className =
        "budget-status-banner " + status;

    setText(
        "budgetStatusText",
        message
    );


    // Replace status icon.

    const oldIcon = document.getElementById(
        "budgetStatusIcon"
    );

    if (oldIcon) {

        const newIcon = document.createElement("i");

        newIcon.id = "budgetStatusIcon";

        newIcon.setAttribute(
            "data-lucide",
            icon
        );

        oldIcon.replaceWith(newIcon);
    }

    if (typeof lucide !== "undefined") {

        lucide.createIcons();
    }
}


// ================= INITIALIZE BUDGET EVENTS =================

function initializeBudgetEvents() {

    const budgetForm =
        document.getElementById("budgetForm");

    const budgetInput =
        document.getElementById("budgetInput");

    const budgetModal =
        document.getElementById("budgetModal");


    // Submit budget form.

    budgetForm.addEventListener(
        "submit",
        handleBudgetSubmit
    );


    // Update preview while typing.

    budgetInput.addEventListener(
        "input",
        updateBudgetPreview
    );


    // Close modal when clicking outside.

    budgetModal.addEventListener(
        "click",
        function (event) {

            if (event.target === budgetModal) {

                const rect =
                    budgetModal.getBoundingClientRect();

                const clickedOutside =
                    event.clientX < rect.left ||
                    event.clientX > rect.right ||
                    event.clientY < rect.top ||
                    event.clientY > rect.bottom;

                if (clickedOutside) {

                    closeBudgetModal();
                }
            }
        }
    );


    // Prevent closing while saving.

    budgetModal.addEventListener(
        "cancel",
        function (event) {

            if (isSavingBudget) {

                event.preventDefault();
            }
        }
    );
}




// ================= INITIALIZE DASHBOARD =================


async function initializeDashboard() {

    initializeBudgetEvents();

    if (typeof lucide !== "undefined") {

        lucide.createIcons();
    }


    // Transaction form submit event.

    const transactionForm =
        document.getElementById("transactionForm");

    if (transactionForm) {

        transactionForm.addEventListener(
            "submit",
            saveTransaction
        );
    }


    // Show all transactions event.

    const showMoreButton =
        document.getElementById("showMoreButton");

    if (showMoreButton) {

        showMoreButton.addEventListener(
            "click",
            function () {

                showAllTransactions =
                    !showAllTransactions;

                renderTransactions();
            }
        );
    }


    // Transaction type change event.

    const transactionType =
        document.getElementById("transactionType");

    if (transactionType) {

        transactionType.addEventListener(
            "change",
            updateCategoryOptions
        );

        updateCategoryOptions();
    }


    // Set today's date.

    setDefaultDate();


    // Initialize month selector and load dashboard data.

    initializeMonthSelector();
}


// ================= PAGE LOAD =================

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializeDashboard
    );

} else {

    initializeDashboard();
}

// Initialize dashboard month selector.

function initializeMonthSelector() {

    const months = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December"
    ];

    // Get current month and year.

    const today = new Date();

    const currentMonth = today.getMonth();
    const currentYear = today.getFullYear();

    let selectedMonth = currentMonth;
    let selectedYear = currentYear;
    let displayYear = currentYear;


    // Get HTML elements.

    const monthSelector =
        document.getElementById("monthSelector");

    const monthSelectorBtn =
        document.getElementById("monthSelectorBtn");

    const monthPicker =
        document.getElementById("monthPicker");

    const selectedMonthLabel =
        document.getElementById("selectedMonth");

    const displayYearLabel =
        document.getElementById("displayYear");

    const monthsGrid =
        document.getElementById("monthsGrid");

    const prevYearBtn =
        document.getElementById("prevYear");

    const nextYearBtn =
        document.getElementById("nextYear");

    const currentMonthBtn =
        document.getElementById("currentMonthBtn");

    const closeMonthPicker =
        document.getElementById("closeMonthPicker");


    // Update selected month on dashboard.

    async function updateSelectedMonth() {

        // Update selected month label.
        selectedMonthLabel.textContent =
            `${months[selectedMonth]} ${selectedYear}`;

        // Convert selected month into YYYY-MM format.
        selectedDashboardMonth =
            `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}`;

        // Reset expanded views.
        showAllTransactions = false;
        showAllExpenseCategories = false;

        // Clear previous month's data.
        transactions = [];
        monthlyBudget = 0;
        monthlyExpenses = 0;

        updateDashboard();

        // Retrieve selected month's data.
        try {

            await loadDashboardData();

        } catch (error) {

            console.error(
                "Unable to load selected month:",
                error
            );

            alert("Unable to load selected month's data.");
        }
    }


    // Open or close month picker.

    function toggleMonthPicker(isOpen) {

        monthPicker.hidden = !isOpen;

        monthSelectorBtn.setAttribute(
            "aria-expanded",
            String(isOpen)
        );

    }


    // Generate month buttons.

    function renderMonths() {

        displayYearLabel.textContent = displayYear;

        monthsGrid.innerHTML = "";

        nextYearBtn.disabled =
            displayYear >= currentYear;


        months.forEach((month, index) => {

            const button =
                document.createElement("button");

            button.type = "button";

            button.className = "month-option";

            button.textContent = month.substring(0, 3);


            // Highlight selected month.

            if (
                index === selectedMonth &&
                displayYear === selectedYear
            ) {
                button.classList.add("active");
            }


            // Disable future months.

            if (
                displayYear > currentYear ||
                (
                    displayYear === currentYear &&
                    index > currentMonth
                )
            ) {
                button.disabled = true;
            }


            // Handle month selection.

            button.addEventListener("click", () => {

                selectedMonth = index;

                selectedYear = displayYear;

                updateSelectedMonth();

                toggleMonthPicker(false);

            });


            monthsGrid.appendChild(button);

        });

    }


    // Open month picker.

    monthSelectorBtn.addEventListener("click", () => {

        const isOpening = monthPicker.hidden;

        if (isOpening) {

            displayYear = selectedYear;

            renderMonths();

        }

        toggleMonthPicker(isOpening);

    });


    // Navigate to previous year.

    prevYearBtn.addEventListener("click", () => {

        displayYear--;

        renderMonths();

    });


    // Navigate to next year.

    nextYearBtn.addEventListener("click", () => {

        if (displayYear < currentYear) {

            displayYear++;

            renderMonths();

        }

    });


    // Reset to current month.

    currentMonthBtn.addEventListener("click", () => {

        selectedMonth = currentMonth;

        selectedYear = currentYear;

        displayYear = currentYear;

        updateSelectedMonth();

        toggleMonthPicker(false);

    });


    // Close using close button.

    closeMonthPicker.addEventListener("click", () => {

        toggleMonthPicker(false);

    });


    // Close when clicking outside.

    document.addEventListener("click", (event) => {

        if (!monthSelector.contains(event.target)) {

            toggleMonthPicker(false);

        }

    });


    // Close using Escape key.

    document.addEventListener("keydown", (event) => {

        if (event.key === "Escape") {

            toggleMonthPicker(false);

        }

    });


    // Initialize default month.

    updateSelectedMonth();

    renderMonths();

}
