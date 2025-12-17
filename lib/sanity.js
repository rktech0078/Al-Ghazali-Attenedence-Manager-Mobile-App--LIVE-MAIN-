
// Sanity API URL provided by user
// Sanity API URL provided by user
const SANITY_API_URL = process.env.EXPO_PUBLIC_SANITY_API_URL;

export const getStudentByGR = async (grNumber) => {
    try {
        // Construct GROQ query to find student by grNumber
        // Check BOTH string and number variations to be safe
        // Check BOTH string and number variations to be safe
        const query = `*[_type == "student" && (grNumber == "${grNumber}" || grNumber == ${grNumber})][0]{
            _id,
            fullName,
            grNumber,
            rollNumber,
            admissionFor,
            photo {
                asset->{
                    url
                }
            }
        }`;
        const encodedQuery = encodeURIComponent(query);

        const url = `${SANITY_API_URL}?query=${encodedQuery}&perspective=drafts`;

        console.log("Fetching Student URL:", url);

        const response = await fetch(url);
        const json = await response.json();

        console.log("Sanity Response:", JSON.stringify(json, null, 2));

        // Sanity returns result in { result: ... }
        return json.result;
    } catch (error) {
        console.error("Error fetching student from Sanity:", error);
        throw error; // Propagate error so ScannerScreen sees it
    }
};

export const getAllStudents = async () => {
    try {
        // Fetch all student documents, requesting specific fields
        const query = `*[_type == "student"]{
            _id,
            fullName,
            fatherName,
            dob,
            fatherCnic,
            rollNumber,
            grNumber,
            gender,
            admissionFor,
            nationality,
            cnicOrBform,
            phoneNumber,
            address,
            photo {
                asset->{
                    url
                }
            }
        }`;
        const encodedQuery = encodeURIComponent(query);
        const url = `${SANITY_API_URL}?query=${encodedQuery}&perspective=drafts`;

        const response = await fetch(url);
        const json = await response.json();

        return json.result || [];
    } catch (error) {
        console.error("Error fetching all students:", error);
        return [];
    }
};
