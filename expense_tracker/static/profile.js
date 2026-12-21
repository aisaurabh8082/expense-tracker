
document.addEventListener("DOMContentLoaded", function () {

    // Initialize Lucide icons.

    if (typeof lucide !== "undefined") {
        lucide.createIcons();
    }


    const editButton = document.getElementById("editButton");
    const cancelButton = document.getElementById("cancelButton");
    const profileForm = document.getElementById("profileForm");

    const fullName = document.getElementById("fullName");
    const mobile = document.getElementById("mobile");

    const formActions = document.getElementById("formActions");
    const profileName = document.getElementById("profileName");
    const profileInitials = document.getElementById("profileInitials");


    let originalName = fullName.value;
    let originalMobile = mobile.value;


    // Enable or disable editing.

    function setEditMode(isEditing) {

        fullName.disabled = !isEditing;
        mobile.disabled = !isEditing;

        formActions.hidden = !isEditing;
        editButton.hidden = isEditing;

        if (isEditing) {
            fullName.focus();
        }
    }


    // Edit profile.

    editButton.addEventListener("click", function () {

        originalName = fullName.value;
        originalMobile = mobile.value;

        setEditMode(true);
    });


    // Cancel profile editing.

    cancelButton.addEventListener("click", function () {

        fullName.value = originalName;
        mobile.value = originalMobile;

        setEditMode(false);
    });


    // Save profile changes locally.


    // Save profile changes into the database.

    profileForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const updatedName = fullName.value.trim();
        const updatedMobile = mobile.value.trim();

        const saveButton = profileForm.querySelector(
            'button[type="submit"]'
        );


        // Validate full name.

        if (!updatedName || updatedName.length > 100) {

            alert("Please enter a valid full name.");

            return;
        }


        // Validate mobile number.

        if (!/^[6-9][0-9]{9}$/.test(updatedMobile)) {

            alert("Please enter a valid 10-digit mobile number.");

            return;
        }


        // Disable the save button while updating.

        saveButton.disabled = true;
        cancelButton.disabled = true;
        saveButton.textContent = "Saving...";


        try {

            // Send updated information to the backend.

            const response = await fetch("/api/profile", {

                method: "PUT",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({

                    full_name: updatedName,

                    mobile: updatedMobile

                })

            });


            const result = await response.json();


            // Handle backend validation errors.

            if (!response.ok || !result.success) {

                alert(
                    result.message || "Unable to update profile."
                );

                return;
            }


            // Update the input fields.

            fullName.value = result.user.full_name;

            mobile.value = result.user.mobile;


            // Update the profile name.

            profileName.textContent = result.user.full_name;


            // Generate updated profile initials.

            profileInitials.textContent = result.user.full_name

                .split(/\s+/)

                .slice(0, 2)

                .map(name => name.charAt(0))

                .join("")

                .toUpperCase();


            // Store updated values for cancel functionality.

            originalName = fullName.value;

            originalMobile = mobile.value;


            // Disable edit mode.

            setEditMode(false);


            // Show success message.

            alert(result.message);


        } catch (error) {

            console.error("Profile update error:", error);

            alert("Something went wrong. Please try again.");


        } finally {

            saveButton.disabled = false;
            cancelButton.disabled = false;

            saveButton.textContent = "Save Changes";

        }

    });


});
