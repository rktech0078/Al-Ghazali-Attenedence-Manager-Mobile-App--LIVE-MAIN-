import { getAllStudents } from '../lib/sanity';
import { cacheStudents, getCachedStudents } from '../lib/offline';

export const StudentService = {
    fetchAll: async () => {
        try {
            // Try fetching from Sanity
            const students = await getAllStudents();
            if (students.length > 0) {
                await cacheStudents(students);
                return students;
            }
        } catch (error) {
            console.warn("Using offline cache due to error:", error);
        }

        // Fallback to cache
        return await getCachedStudents();
    },

    getCached: async () => {
        return await getCachedStudents();
    }
};
