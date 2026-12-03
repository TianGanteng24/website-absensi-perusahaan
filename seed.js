const bcrypt = require('bcryptjs');
const db = require('./config/db');

const employees = [
    // Admin System (HR & GA / IT)
    { nip: 'KSA-001', name: 'Devina Gena Solehah', position: 'HR & GA', department: 'HR & GA', email: 'hrd@kalinda.co.id', role: 'admin' },
    { nip: 'KSA-002', name: 'Sani Hilal', position: 'IT', department: 'IT', email: 'it@kalinda.co.id', role: 'admin' },

    // Top Management
    { nip: 'KSA-003', name: 'Nofri Doni', position: 'Direktur', department: 'Direksi', email: 'nofri@kalinda.co.id', role: 'user' },
    { nip: 'KSA-004', name: 'Reza Deswita', position: 'Personal Assistant', department: 'Direksi', email: 'reza@kalinda.co.id', role: 'user' },
    { nip: 'KSA-005', name: 'Nanda Gusna Rahman', position: 'General Manager', department: 'Management', email: 'nanda@kalinda.co.id', role: 'user' },

    // Sales & Marketing
    { nip: 'KSA-006', name: 'Syavia Zagita', position: 'Sales Director', department: 'Sales', email: 'syavia@kalinda.co.id', role: 'user' },
    { nip: 'KSA-007', name: 'Rifka Fahira', position: 'Marketing Executive', department: 'Marketing', email: 'rifka@kalinda.co.id', role: 'user' },
    { nip: 'KSA-008', name: 'Febi Ricki Amelianti', position: 'After Sales Service', department: 'Sales', email: 'febi@kalinda.co.id', role: 'user' },
    { nip: 'KSA-009', name: 'Azis Azahro', position: 'AM - Light Industry', department: 'Sales', email: 'azis@kalinda.co.id', role: 'user' },
    { nip: 'KSA-010', name: 'Galuh Riana', position: 'AM - EPC Segment', department: 'Sales', email: 'galuh@kalinda.co.id', role: 'user' },
    { nip: 'KSA-011', name: 'Heni Septaretta Stanny', position: 'AM - EPC Segment', department: 'Sales', email: 'heni@kalinda.co.id', role: 'user' },
    { nip: 'KSA-012', name: 'Aulia Sahira', position: 'AM - Retail', department: 'Sales', email: 'aulia@kalinda.co.id', role: 'user' },
    { nip: 'KSA-013', name: 'Jihan Aulia', position: 'AM - Oil & Gas', department: 'Sales', email: 'jihan@kalinda.co.id', role: 'user' },
    { nip: 'KSA-014', name: 'Novialviyanti', position: 'AM - Enterprise', department: 'Sales', email: 'novi@kalinda.co.id', role: 'user' },
    { nip: 'KSA-015', name: 'Ryo Susanto', position: 'AM - Powerplant', department: 'Sales', email: 'ryo@kalinda.co.id', role: 'user' },

    // Presales Engineer
    { nip: 'KSA-016', name: 'Rio Rizky Rinaldi', position: 'Presales Engineer Industrial 1', department: 'Presales', email: 'rio@kalinda.co.id', role: 'user' },
    { nip: 'KSA-017', name: 'Alief Fadhlal Handoko', position: 'Presales Engineer Industrial 2', department: 'Presales', email: 'alief@kalinda.co.id', role: 'user' },
    { nip: 'KSA-018', name: 'Izzamu Aini Wafa', position: 'Presales Engineer Industrial 3', department: 'Presales', email: 'izzamu@kalinda.co.id', role: 'user' },

    // Project & Service
    { nip: 'KSA-019', name: 'Jonson Simurat', position: 'Project & Service Manager', department: 'Project & Service', email: 'jonson@kalinda.co.id', role: 'user' },
    { nip: 'KSA-020', name: 'Adek Ramadhan', position: 'Project Engineer', department: 'Project & Service', email: 'adek@kalinda.co.id', role: 'user' },
    { nip: 'KSA-021', name: 'M. Haykal Ramadhan', position: 'Project Engineer', department: 'Project & Service', email: 'haykal@kalinda.co.id', role: 'user' },
    { nip: 'KSA-022', name: 'Lukman Haris', position: 'Service Engineer', department: 'Project & Service', email: 'lukman@kalinda.co.id', role: 'user' },
    { nip: 'KSA-023', name: 'M. Prima', position: 'Service Engineer', department: 'Project & Service', email: 'prima@kalinda.co.id', role: 'user' },

    // Logistic & Workshop
    { nip: 'KSA-024', name: 'Ahmad Mubari', position: 'Logistic & Head Workshop', department: 'Logistic', email: 'mubari@kalinda.co.id', role: 'user' },
    { nip: 'KSA-025', name: 'Ahmad Nanang Bayu', position: 'M/E Technician', department: 'Workshop', email: 'nanang@kalinda.co.id', role: 'user' },

    // HSE, SCM, Finance, GA Support
    { nip: 'KSA-026', name: 'Ari Permana', position: 'HSE', department: 'HSE', email: 'ari@kalinda.co.id', role: 'user' },
    { nip: 'KSA-027', name: 'Frandiga Lutfhi', position: 'Supply Chain Management', department: 'SCM', email: 'frandiga@kalinda.co.id', role: 'user' },
    { nip: 'KSA-028', name: 'Alang Putra Ridandi', position: 'Supply Chain Management', department: 'SCM', email: 'alang@kalinda.co.id', role: 'user' },
    { nip: 'KSA-029', name: 'Novita Sari', position: 'Finance', department: 'Finance', email: 'novita@kalinda.co.id', role: 'user' },
    { nip: 'KSA-030', name: 'Chunita Yunindya', position: 'Finance', department: 'Finance', email: 'chunita@kalinda.co.id', role: 'user' },
    { nip: 'KSA-031', name: 'Okvita Sriwijayanti', position: 'Tax Accounting', department: 'Finance', email: 'okvita@kalinda.co.id', role: 'user' },
    { nip: 'KSA-032', name: 'Rayford Nias Gabriella', position: 'Receptionist', department: 'HR & GA', email: 'rayford@kalinda.co.id', role: 'user' },
    { nip: 'KSA-033', name: 'Hendy Nugroho', position: 'Driver', department: 'HR & GA', email: 'hendy@kalinda.co.id', role: 'user' },
    { nip: 'KSA-034', name: 'Nadhia Ayu Safitri', position: 'Admin General', department: 'HR & GA', email: 'nadhia@kalinda.co.id', role: 'user' },
    { nip: 'KSA-035', name: 'Iman Maulana', position: 'Back Office', department: 'HR & GA', email: 'iman@kalinda.co.id', role: 'user' }
];

async function seed() {
    const hashedPassword = await bcrypt.hash('123456', 10);
    for (const emp of employees) {
        await db.query(
            `INSERT IGNORE INTO users (nip, name, position, department, email, password, role) 
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [emp.nip, emp.name, emp.position, emp.department, emp.email, hashedPassword, emp.role]
        );
    }
    console.log('Seeder PT Kalinda Sukses Abadi selesai! Password default: 123456');
    process.exit();
}

seed();