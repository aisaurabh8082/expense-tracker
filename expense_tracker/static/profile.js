
document.addEventListener("DOMContentLoaded", function () {

    // ================= INITIALIZE ICONS =================

    function initializeIcons() {

        if (typeof lucide !== "undefined") {

            lucide.createIcons();

        }

    }

    initializeIcons();


    // ================= PROFILE ELEMENTS =================

    const editButton =
        document.getElementById("editButton");

    const cancelButton =
        document.getElementById("cancelButton");

    const profileForm =
        document.getElementById("profileForm");

    const fullName =
        document.getElementById("fullName");

    const mobile =
        document.getElementById("mobile");

    const formActions =
        document.getElementById("formActions");

    const profileName =
        document.getElementById("profileName");

    const profileInitials =
        document.getElementById("profileInitials");

    const saveButton =
        profileForm.querySelector('button[type="submit"]');


    // ================= PROFILE PHOTO ELEMENTS =================

    const profileImage =
        document.getElementById("profileImage");

    const profilePhotoInput =
        document.getElementById("profilePhotoInput");

    const changePhotoButton =
        document.getElementById("changePhotoButton");

    const removePhotoButton =
        document.getElementById("removePhotoButton");


    // ================= ORIGINAL PROFILE VALUES =================

    let originalName = fullName.value;

    let originalMobile = mobile.value;


    // ================= GENERATE PROFILE INITIALS =================

    function generateInitials(name) {

        return name
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map(word => word.charAt(0))
            .join("")
            .toUpperCase();

    }


    // ================= EDIT MODE =================

    function setEditMode(isEditing) {

        fullName.disabled = !isEditing;

        mobile.disabled = !isEditing;

        formActions.hidden = !isEditing;

        editButton.hidden = isEditing;

        if (isEditing) {

            fullName.focus();

        }

    }


    // ================= EDIT PROFILE =================

    editButton.addEventListener("click", function () {

        originalName = fullName.value;

        originalMobile = mobile.value;

        setEditMode(true);

    });


    // ================= CANCEL PROFILE EDITING =================

    cancelButton.addEventListener("click", function () {

        fullName.value = originalName;

        mobile.value = originalMobile;

        setEditMode(false);

    });


    // ================= PROFILE VALIDATION =================

    function validateProfile(name, mobileNumber) {

        if (!name || name.length > 100) {

            alert("Please enter a valid full name.");

            return false;

        }

        if (!/^[6-9][0-9]{9}$/.test(mobileNumber)) {

            alert("Please enter a valid 10-digit mobile number.");

            return false;

        }

        return true;

    }


    // ================= SAVE PROFILE CHANGES =================

    profileForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const updatedName = fullName.value.trim();

        const updatedMobile = mobile.value.trim();


        // Validate profile information.

        if (!validateProfile(updatedName, updatedMobile)) {

            return;

        }


        // Disable buttons and fields while saving.

        saveButton.disabled = true;

        cancelButton.disabled = true;

        fullName.disabled = true;

        mobile.disabled = true;

        saveButton.textContent = "Saving...";


        let savedSuccessfully = false;


        try {

            // Send updated profile information to Flask.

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

                    result.message ||
                    "Unable to update profile."

                );

                return;

            }


            // Update profile input fields.

            fullName.value = result.user.full_name;

            mobile.value = result.user.mobile;


            // Update displayed profile name.

            profileName.textContent =
                result.user.full_name;


            // Update profile initials.

            profileInitials.textContent =
                generateInitials(result.user.full_name);


            // Store updated original values.

            originalName = fullName.value;

            originalMobile = mobile.value;


            savedSuccessfully = true;


            // Disable edit mode.

            setEditMode(false);


            // Display success message.

            alert(

                result.message ||
                "Profile updated successfully."

            );


        } catch (error) {

            console.error("Profile update error:", error);

            alert("Something went wrong. Please try again.");


        } finally {

            saveButton.disabled = false;

            cancelButton.disabled = false;

            saveButton.textContent = "Save Changes";


            // Keep editing enabled if saving failed.

            if (!savedSuccessfully) {

                setEditMode(true);

            }

        }

    });


    // ================= PROFILE PHOTO VALIDATION =================

    function validateProfilePhoto(file) {

        const allowedTypes = [

            "image/jpeg",

            "image/png",

            "image/webp"

        ];


        // Validate image format.

        if (!allowedTypes.includes(file.type)) {

            alert("Please select a JPG, PNG or WEBP image.");

            return false;

        }


        // Maximum allowed file size: 5 MB.

        const maxFileSize = 5 * 1024 * 1024;


        if (file.size > maxFileSize) {

            alert("Image size must not exceed 5 MB.");

            return false;

        }


        if (file.size === 0) {

            alert("The selected image is empty.");

            return false;

        }

        return true;

    }


    // ================= PROFILE PHOTO LOADING STATE =================

    function setPhotoLoading(isLoading, message = "Uploading...") {

        changePhotoButton.disabled = isLoading;

        removePhotoButton.disabled = isLoading;

        profilePhotoInput.disabled = isLoading;


        if (isLoading) {

            changePhotoButton.textContent = message;

        } else {

            changePhotoButton.innerHTML = `
                <i data-lucide="camera"></i>
                Change Photo
            `;

            initializeIcons();

        }

    }


    // ================= DISPLAY PROFILE PICTURE =================

    function displayProfilePicture(imageUrl) {

        profileImage.src = imageUrl;

        profileImage.hidden = false;

        profileInitials.hidden = true;

        removePhotoButton.hidden = false;

    }


    // ================= DISPLAY PROFILE INITIALS =================

    function displayProfileInitials() {

        profileImage.hidden = true;

        profileImage.removeAttribute("src");

        profileInitials.textContent =
            generateInitials(profileName.textContent);

        profileInitials.hidden = false;

        removePhotoButton.hidden = true;

    }


    // ================= OPEN IMAGE SELECTOR =================

    changePhotoButton.addEventListener("click", function () {

        profilePhotoInput.click();

    });


    // ================= UPLOAD PROFILE PICTURE =================

    profilePhotoInput.addEventListener("change", async function () {

        const file = profilePhotoInput.files[0];


        // Return if no image was selected.

        if (!file) {

            return;

        }


        // Validate the selected image.

        if (!validateProfilePhoto(file)) {

            profilePhotoInput.value = "";

            return;

        }


        // Prepare image data for uploading.

        const formData = new FormData();

        formData.append("photo", file);


        // Display loading state.

        setPhotoLoading(true, "Uploading...");


        try {

            // Upload image to Flask backend.

            const response = await fetch("/api/profile/photo", {

                method: "POST",

                body: formData

            });


            const result = await response.json();


            // Handle upload errors.

            if (!response.ok || !result.success) {

                alert(

                    result.message ||
                    "Unable to upload profile picture."

                );

                return;

            }


            // Display the uploaded profile picture.

            displayProfilePicture(result.profile_picture);


            // Display success message.

            alert(

                result.message ||
                "Profile picture updated successfully."

            );


        } catch (error) {

            console.error("Profile picture upload error:", error);

            alert("Unable to upload profile picture. Please try again.");


        } finally {

            // Reset image selection.

            profilePhotoInput.value = "";


            // Restore button state.

            setPhotoLoading(false);

        }

    });


    // ================= REMOVE PROFILE PICTURE =================

    removePhotoButton.addEventListener("click", async function () {

        // Ask for confirmation before removing the picture.

        const confirmed = confirm(

            "Are you sure you want to remove your profile picture?"

        );


        if (!confirmed) {

            return;

        }


        // Display loading state.

        setPhotoLoading(true, "Removing...");


        try {

            // Send delete request to Flask backend.

            const response = await fetch("/api/profile/photo", {

                method: "DELETE"

            });


            const result = await response.json();


            // Handle removal errors.

            if (!response.ok || !result.success) {

                alert(

                    result.message ||
                    "Unable to remove profile picture."

                );

                return;

            }


            // Display profile initials instead of the picture.

            displayProfileInitials();


            // Display success message.

            alert(

                result.message ||
                "Profile picture removed successfully."

            );


        } catch (error) {

            console.error("Profile picture removal error:", error);

            alert("Unable to remove profile picture. Please try again.");


        } finally {

            // Restore button state.

            setPhotoLoading(false);

        }

    });


    // ================= INITIAL PAGE STATE =================

    setEditMode(false);

});
