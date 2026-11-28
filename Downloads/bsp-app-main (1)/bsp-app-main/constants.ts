import { 
  Student, Teacher, Admin, Department, AttendanceRecord, UserRole, AttendanceStatus, 
  StudentYear, StudentDivision, Notification, User, TermWorkRecord, StudentApplication, TermWorkSubject
} from './types';

export const MOCK_STUDENTS: Student[] = [
  // === Mechanical (c1) ===
  // FY
  { id: 's1', name: 'Aarav Sharma', mobile: '9876543201', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-FY-A-01', year: StudentYear.FY, division: StudentDivision.A },
  { id: 's2', name: 'Aditi Singh', mobile: '9876543202', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-FY-A-02', year: StudentYear.FY, division: StudentDivision.A },
  { id: 's3', name: 'Arjun Reddy', mobile: '9876543203', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-FY-B-03', year: StudentYear.FY, division: StudentDivision.B },
  { id: 's4', name: 'Anika Gupta', mobile: '9876543204', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-FY-B-04', year: StudentYear.FY, division: StudentDivision.B },
  { id: 's5', name: 'Aryan Kumar', mobile: '9876543205', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-FY-C-05', year: StudentYear.FY, division: StudentDivision.C },
  { id: 's6', name: 'Avani Desai', mobile: '9876543206', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-FY-C-06', year: StudentYear.FY, division: StudentDivision.C },
  // SY
  { id: 's7', name: 'Bhuvan Verma', mobile: '9876543207', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-A-07', year: StudentYear.SY, division: StudentDivision.A },
  { id: 's8', name: 'Bhavna Joshi', mobile: '9876543208', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-A-08', year: StudentYear.SY, division: StudentDivision.A },
  // SY-B Students from image
  { id: 's91', name: 'Aditya Mahamulkar', mobile: '9876543291', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-01', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's92', name: 'Akoskar Samarth Kailas', mobile: '9876543292', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-02', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's93', name: 'Bhujbal Akash Prakash', mobile: '9876543293', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-03', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's94', name: 'Todkar Rutuja Om', mobile: '9876543294', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-04', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's95', name: 'Chabukswar Kunal Sachin', mobile: '9876543295', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-05', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's96', name: 'Chavan Rudraksha Uttam', mobile: '9876543296', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-06', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's97', name: 'Dalimbkar Om Suhas', mobile: '9876543297', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-07', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's98', name: 'Dalimbkar Sai Suhas', mobile: '9876543298', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-08', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's99', name: 'Darekar Shubham Anil', mobile: '9876543299', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-09', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's100', name: 'Dhavale Mayur Somnath', mobile: '9876543300', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-10', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's101', name: 'Dhotre Arush Subhash', mobile: '9876543301', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-11', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's102', name: 'Dhotre Jagdish Krushna', mobile: '9876543302', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-12', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's103', name: 'Dolare Anushka Netaji', mobile: '9876543303', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-13', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's104', name: 'Gadekar Anup Ashok', mobile: '9876543304', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-14', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's105', name: 'Gagare Sai Babasaheb', mobile: '9876543305', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-15', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's106', name: 'Gaikwad Suyash Satish', mobile: '9876543306', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-16', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's107', name: 'Ghule Sumit Madan', mobile: '9876543307', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-17', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's108', name: 'Gite Vaibhav Shivdas', mobile: '9876543308', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-18', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's109', name: 'Gurav Sarthak Sachin', mobile: '9876543309', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-19', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's110', name: 'Yogendra Sujit Shinde', mobile: '9876543310', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-20', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's111', name: 'Humnabadkar Mandar Madan', mobile: '9876543311', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-21', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's112', name: 'Jadhav Ishan Ramesh', mobile: '9876543312', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-22', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's113', name: 'Jadhav Omkar Ravindra', mobile: '9876543313', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-23', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's114', name: 'Jadkar Mayuri Popat', mobile: '9876543314', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-24', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's115', name: 'Kadam Rushikesh Rajkumar', mobile: '9876543315', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-25', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's116', name: 'Kamble Sharon Prashant', mobile: '9876543316', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-26', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's117', name: 'Khalate Deviraj Uttam', mobile: '9876543317', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-27', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's118', name: 'Khandagale Payal Vijay', mobile: '9876543318', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-28', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's119', name: 'Kithe Sonal Bhausaheb', mobile: '9876543319', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-29', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's120', name: 'Koli Shravan Bhima', mobile: '9876543320', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-30', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's121', name: 'Londhe Aakash Pandurang', mobile: '9876543321', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-31', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's122', name: 'Madhulika Rahasa Sahu', mobile: '9876543322', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-32', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's123', name: 'Manale Sundar Anil', mobile: '9876543323', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-33', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's124', name: 'Manjule Shruti Lahu', mobile: '9876543324', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-34', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's125', name: 'Omkar Prakash Tambe', mobile: '9876543325', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-35', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's126', name: 'Parashar Renuka Santosh', mobile: '9876543326', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-36', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's127', name: 'Parhad Yashraj Santosh', mobile: '9876543327', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-37', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's128', name: 'Pushkraj Mahendra Deshmukh', mobile: '9876543328', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-38', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's129', name: 'Sandbhor Sujit Dnyaneshwar', mobile: '9876543329', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-39', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's130', name: 'Sarthak Darekar', mobile: '9876543330', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-40', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's131', name: 'Savakare Rajesh Murlidhar', mobile: '9876543331', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-41', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's132', name: 'Utekar Sanchit Ganesh', mobile: '9876543332', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-42', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's133', name: 'Shaikh Subhanalla Husensab', mobile: '9876543333', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-43', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's134', name: 'Shelke Bhagavat Vitthal', mobile: '9876543334', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-44', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's135', name: 'Thikekar Kartiki Dattatray', mobile: '9876543335', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-45', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's136', name: 'Shivale Siddhant Uddhav', mobile: '9876543336', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-46', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's137', name: 'Shraddha Dasharath Samal', mobile: '9876543337', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-47', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's138', name: 'Sidhu Inderjit Singh Jasbir Singh', mobile: '9876543338', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-48', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's139', name: 'Sonwane Ayush Anil', mobile: '9876543339', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-49', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's140', name: 'Tarkase Radhakrushna Anil', mobile: '9876543340', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-50', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's141', name: 'Temgire Shubham Santosh', mobile: '9876543341', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-51', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's142', name: 'Thakur Prachi Gopal', mobile: '9876543342', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-52', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's143', name: 'Shelke Vaishnavi Narayan', mobile: '9876543343', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-53', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's144', name: 'Bhadkwad Rohan David', mobile: '9876543344', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-B-54', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's11', name: 'Balaji More', mobile: '9876543211', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-C-11', year: StudentYear.SY, division: StudentDivision.C },
  { id: 's12', name: 'Bhagyashree Patil', mobile: '9876543212', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-SY-C-12', year: StudentYear.SY, division: StudentDivision.C },
  // TY
  { id: 's13', name: 'Chetan Bhagat', mobile: '9876543213', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-TY-A-13', year: StudentYear.TY, division: StudentDivision.A },
  { id: 's14', name: 'Charu Lata', mobile: '9876543214', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-TY-A-14', year: StudentYear.TY, division: StudentDivision.A },
  { id: 's15', name: 'Chirag Mehta', mobile: '9876543215', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-TY-B-15', year: StudentYear.TY, division: StudentDivision.B },
  { id: 's16', name: 'Chandni Rao', mobile: '9876543216', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-TY-B-16', year: StudentYear.TY, division: StudentDivision.B },
  { id: 's17', name: 'Chandan Kumar', mobile: '9876543217', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-TY-C-17', year: StudentYear.TY, division: StudentDivision.C },
  { id: 's18', name: 'Chitra Iyer', mobile: '9876543218', role: UserRole.Student, departmentId: 'c1', rollNumber: 'ME-TY-C-18', year: StudentYear.TY, division: StudentDivision.C },

  // === Civil (c2) ===
  // FY
  { id: 's19', name: 'Dev Patel', mobile: '9876543219', role: UserRole.Student, departmentId: 'c2', rollNumber: 'CE-FY-A-01', year: StudentYear.FY, division: StudentDivision.A },
  { id: 's20', name: 'Diya Mirza', mobile: '9876543220', role: UserRole.Student, departmentId: 'c2', rollNumber: 'CE-FY-A-02', year: StudentYear.FY, division: StudentDivision.A },
  { id: 's21', name: 'Dhruv Shah', mobile: '9876543221', role: UserRole.Student, departmentId: 'c2', rollNumber: 'CE-FY-B-03', year: StudentYear.FY, division: StudentDivision.B },
  { id: 's22', name: 'Disha Agarwal', mobile: '9876543222', role: UserRole.Student, departmentId: 'c2', rollNumber: 'CE-FY-B-04', year: StudentYear.FY, division: StudentDivision.B },
  { id: 's23', name: 'Darshan Dave', mobile: '9876543223', role: UserRole.Student, departmentId: 'c2', rollNumber: 'CE-FY-C-05', year: StudentYear.FY, division: StudentDivision.C },
  { id: 's24', name: 'Deepika Nair', mobile: '9876543224', role: UserRole.Student, departmentId: 'c2', rollNumber: 'CE-FY-C-06', year: StudentYear.FY, division: StudentDivision.C },
  // SY
  { id: 's25', name: 'Eshan Sharma', mobile: '9876543225', role: UserRole.Student, departmentId: 'c2', rollNumber: 'CE-SY-A-07', year: StudentYear.SY, division: StudentDivision.A },
  { id: 's26', name: 'Esha Gupta', mobile: '9876543226', role: UserRole.Student, departmentId: 'c2', rollNumber: 'CE-SY-A-08', year: StudentYear.SY, division: StudentDivision.A },
  { id: 's27', name: 'Ekant Singh', mobile: '9876543227', role: UserRole.Student, departmentId: 'c2', rollNumber: 'CE-SY-B-09', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's28', name: 'Ekta Kapoor', mobile: '9876543228', role: UserRole.Student, departmentId: 'c2', rollNumber: 'CE-SY-B-10', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's29', name: 'Farhan Khan', mobile: '9876543229', role: UserRole.Student, departmentId: 'c2', rollNumber: 'CE-SY-C-11', year: StudentYear.SY, division: StudentDivision.C },
  { id: 's30', name: 'Falguni Pathak', mobile: '9876543230', role: UserRole.Student, departmentId: 'c2', rollNumber: 'CE-SY-C-12', year: StudentYear.SY, division: StudentDivision.C },
  // TY
  { id: 's31', name: 'Gaurav Kumar', mobile: '9876543231', role: UserRole.Student, departmentId: 'c2', rollNumber: 'CE-TY-A-13', year: StudentYear.TY, division: StudentDivision.A },
  { id: 's32', name: 'Gita Reddy', mobile: '9876543232', role: UserRole.Student, departmentId: 'c2', rollNumber: 'CE-TY-A-14', year: StudentYear.TY, division: StudentDivision.A },
  { id: 's33', name: 'Girish Karnad', mobile: '9876543233', role: UserRole.Student, departmentId: 'c2', rollNumber: 'CE-TY-B-15', year: StudentYear.TY, division: StudentDivision.B },
  { id: 's34', name: 'Gayatri Devi', mobile: '9876543234', role: UserRole.Student, departmentId: 'c2', rollNumber: 'CE-TY-B-16', year: StudentYear.TY, division: StudentDivision.B },
  { id: 's35', name: 'Ganesh Gaitonde', mobile: '9876543235', role: UserRole.Student, departmentId: 'c2', rollNumber: 'CE-TY-C-17', year: StudentYear.TY, division: StudentDivision.C },
  { id: 's36', name: 'Geeta Phogat', mobile: '9876543236', role: UserRole.Student, departmentId: 'c2', rollNumber: 'CE-TY-C-18', year: StudentYear.TY, division: StudentDivision.C },

  // === ENTC (c3) ===
  { id: 's37', name: 'Harish Iyer', mobile: '9876543237', role: UserRole.Student, departmentId: 'c3', rollNumber: 'ENTC-FY-A-01', year: StudentYear.FY, division: StudentDivision.A },
  { id: 's38', name: 'Hema Malini', mobile: '9876543238', role: UserRole.Student, departmentId: 'c3', rollNumber: 'ENTC-FY-A-02', year: StudentYear.FY, division: StudentDivision.A },
  { id: 's39', name: 'Ishaan Singh', mobile: '9876543239', role: UserRole.Student, departmentId: 'c3', rollNumber: 'ENTC-FY-B-03', year: StudentYear.FY, division: StudentDivision.B },
  { id: 's40', name: 'Indira Varma', mobile: '9876543240', role: UserRole.Student, departmentId: 'c3', rollNumber: 'ENTC-FY-B-04', year: StudentYear.FY, division: StudentDivision.B },
  { id: 's41', name: 'Jatin Kumar', mobile: '9876543241', role: UserRole.Student, departmentId: 'c3', rollNumber: 'ENTC-FY-C-05', year: StudentYear.FY, division: StudentDivision.C },
  { id: 's42', name: 'Jiya Nair', mobile: '9876543242', role: UserRole.Student, departmentId: 'c3', rollNumber: 'ENTC-FY-C-06', year: StudentYear.FY, division: StudentDivision.C },
  // SY
  { id: 's43', name: 'Karan Verma', mobile: '9876543243', role: UserRole.Student, departmentId: 'c3', rollNumber: 'ENTC-SY-A-07', year: StudentYear.SY, division: StudentDivision.A },
  { id: 's44', name: 'Kavita Krishnamurthy', mobile: '9876543244', role: UserRole.Student, departmentId: 'c3', rollNumber: 'ENTC-SY-A-08', year: StudentYear.SY, division: StudentDivision.A },
  { id: 's45', name: 'Lalit Modi', mobile: '9876543245', role: UserRole.Student, departmentId: 'c3', rollNumber: 'ENTC-SY-B-09', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's46', name: 'Lata Joshi', mobile: '9876543246', role: UserRole.Student, departmentId: 'c3', rollNumber: 'ENTC-SY-B-10', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's47', name: 'Manish Kumar', mobile: '9876543247', role: UserRole.Student, departmentId: 'c3', rollNumber: 'ENTC-SY-C-11', year: StudentYear.SY, division: StudentDivision.C },
  { id: 's48', name: 'Madhuri Dixit', mobile: '9876543248', role: UserRole.Student, departmentId: 'c3', rollNumber: 'ENTC-SY-C-12', year: StudentYear.SY, division: StudentDivision.C },
  // TY
  { id: 's49', name: 'Naveen Polishetty', mobile: '9876543249', role: UserRole.Student, departmentId: 'c3', rollNumber: 'ENTC-TY-A-13', year: StudentYear.TY, division: StudentDivision.A },
  { id: 's50', name: 'Neha Desai', mobile: '9876543250', role: UserRole.Student, departmentId: 'c3', rollNumber: 'ENTC-TY-A-14', year: StudentYear.TY, division: StudentDivision.A },
  { id: 's51', name: 'Omkar Pawar', mobile: '9876543251', role: UserRole.Student, departmentId: 'c3', rollNumber: 'ENTC-TY-B-15', year: StudentYear.TY, division: StudentDivision.B },
  { id: 's52', name: 'Priya Rao', mobile: '9876543252', role: UserRole.Student, departmentId: 'c3', rollNumber: 'ENTC-TY-B-16', year: StudentYear.TY, division: StudentDivision.B },
  { id: 's53', name: 'Rohan Shah', mobile: '9876543253', role: UserRole.Student, departmentId: 'c3', rollNumber: 'ENTC-TY-C-17', year: StudentYear.TY, division: StudentDivision.C },
  { id: 's54', name: 'Rani Mukerji', mobile: '9876543254', role: UserRole.Student, departmentId: 'c3', rollNumber: 'ENTC-TY-C-18', year: StudentYear.TY, division: StudentDivision.C },

  // === IT (c4) ===
  { id: 's55', name: 'Suresh Raina', mobile: '9876543255', role: UserRole.Student, departmentId: 'c4', rollNumber: 'IT-FY-A-01', year: StudentYear.FY, division: StudentDivision.A },
  { id: 's56', name: 'Sonia Agarwal', mobile: '9876543256', role: UserRole.Student, departmentId: 'c4', rollNumber: 'IT-FY-A-02', year: StudentYear.FY, division: StudentDivision.A },
  { id: 's57', name: 'Tarun Kumar', mobile: '9876543257', role: UserRole.Student, departmentId: 'c4', rollNumber: 'IT-FY-B-03', year: StudentYear.FY, division: StudentDivision.B },
  { id: 's58', name: 'Tara Sharma', mobile: '9876543258', role: UserRole.Student, departmentId: 'c4', rollNumber: 'IT-FY-B-04', year: StudentYear.FY, division: StudentDivision.B },
  { id: 's59', name: 'Uday Chopra', mobile: '9876543259', role: UserRole.Student, departmentId: 'c4', rollNumber: 'IT-FY-C-05', year: StudentYear.FY, division: StudentDivision.C },
  { id: 's60', name: 'Urmila Matondkar', mobile: '9876543260', role: UserRole.Student, departmentId: 'c4', rollNumber: 'IT-FY-C-06', year: StudentYear.FY, division: StudentDivision.C },
  // SY
  { id: 's61', name: 'Varun Dhawan', mobile: '9876543261', role: UserRole.Student, departmentId: 'c4', rollNumber: 'IT-SY-A-07', year: StudentYear.SY, division: StudentDivision.A },
  { id: 's62', name: 'Vidya Balan', mobile: '9876543262', role: UserRole.Student, departmentId: 'c4', rollNumber: 'IT-SY-A-08', year: StudentYear.SY, division: StudentDivision.A },
  { id: 's63', name: 'Vivek Oberoi', mobile: '9876543263', role: UserRole.Student, departmentId: 'c4', rollNumber: 'IT-SY-B-09', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's64', name: 'Vaani Kapoor', mobile: '9876543264', role: UserRole.Student, departmentId: 'c4', rollNumber: 'IT-SY-B-10', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's65', name: 'Yash Kumar', mobile: '9876543265', role: UserRole.Student, departmentId: 'c4', rollNumber: 'IT-SY-C-11', year: StudentYear.SY, division: StudentDivision.C },
  { id: 's66', name: 'Yami Gautam', mobile: '9876543266', role: UserRole.Student, departmentId: 'c4', rollNumber: 'IT-SY-C-12', year: StudentYear.SY, division: StudentDivision.C },
  // TY
  { id: 's67', name: 'Zayn Khan', mobile: '9876543267', role: UserRole.Student, departmentId: 'c4', rollNumber: 'IT-TY-A-13', year: StudentYear.TY, division: StudentDivision.A },
  { id: 's68', name: 'Zoya Akhtar', mobile: '9876543268', role: UserRole.Student, departmentId: 'c4', rollNumber: 'IT-TY-A-14', year: StudentYear.TY, division: StudentDivision.A },
  { id: 's69', name: 'Anil Kapoor', mobile: '9876543269', role: UserRole.Student, departmentId: 'c4', rollNumber: 'IT-TY-B-15', year: StudentYear.TY, division: StudentDivision.B },
  { id: 's70', name: 'Anushka Sharma', mobile: '9876543270', role: UserRole.Student, departmentId: 'c4', rollNumber: 'IT-TY-B-16', year: StudentYear.TY, division: StudentDivision.B },
  { id: 's71', name: 'Boman Irani', mobile: '9876543271', role: UserRole.Student, departmentId: 'c4', rollNumber: 'IT-TY-C-17', year: StudentYear.TY, division: StudentDivision.C },
  { id: 's72', name: 'Bina Das', mobile: '9876543272', role: UserRole.Student, departmentId: 'c4', rollNumber: 'IT-TY-C-18', year: StudentYear.TY, division: StudentDivision.C },
  
  // === Computer (c5) ===
  { id: 's73', name: 'Chetan Gupta', mobile: '9876543273', role: UserRole.Student, departmentId: 'c5', rollNumber: 'CO-FY-A-01', year: StudentYear.FY, division: StudentDivision.A },
  { id: 's74', name: 'Catherine Tresa', mobile: '9876543274', role: UserRole.Student, departmentId: 'c5', rollNumber: 'CO-FY-A-02', year: StudentYear.FY, division: StudentDivision.A },
  { id: 's75', name: 'Dinesh Karthik', mobile: '9876543275', role: UserRole.Student, departmentId: 'c5', rollNumber: 'CO-FY-B-03', year: StudentYear.FY, division: StudentDivision.B },
  { id: 's76', name: 'Divya Bharti', mobile: '9876543276', role: UserRole.Student, departmentId: 'c5', rollNumber: 'CO-FY-B-04', year: StudentYear.FY, division: StudentDivision.B },
  { id: 's77', name: 'Emraan Hashmi', mobile: '9876543277', role: UserRole.Student, departmentId: 'c5', rollNumber: 'CO-FY-C-05', year: StudentYear.FY, division: StudentDivision.C },
  { id: 's78', name: 'Erica Fernandes', mobile: '9876543278', role: UserRole.Student, departmentId: 'c5', rollNumber: 'CO-FY-C-06', year: StudentYear.FY, division: StudentDivision.C },
  // SY
  { id: 's79', name: 'Fawad Khan', mobile: '9876543279', role: UserRole.Student, departmentId: 'c5', rollNumber: 'CO-SY-A-07', year: StudentYear.SY, division: StudentDivision.A },
  { id: 's80', name: 'Fatima Sana Shaikh', mobile: '9876543280', role: UserRole.Student, departmentId: 'c5', rollNumber: 'CO-SY-A-08', year: StudentYear.SY, division: StudentDivision.A },
  { id: 's81', name: 'Govinda Kumar', mobile: '9876543281', role: UserRole.Student, departmentId: 'c5', rollNumber: 'CO-SY-B-09', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's82', name: 'Gauhar Khan', mobile: '9876543282', role: UserRole.Student, departmentId: 'c5', rollNumber: 'CO-SY-B-10', year: StudentYear.SY, division: StudentDivision.B },
  { id: 's83', name: 'Harman Baweja', mobile: '9876543283', role: UserRole.Student, departmentId: 'c5', rollNumber: 'CO-SY-C-11', year: StudentYear.SY, division: StudentDivision.C },
  { id: 's84', name: 'Hansika Motwani', mobile: '9876543284', role: UserRole.Student, departmentId: 'c5', rollNumber: 'CO-SY-C-12', year: StudentYear.SY, division: StudentDivision.C },
  // TY
  { id: 's85', name: 'Imran Khan', mobile: '9876543285', role: UserRole.Student, departmentId: 'c5', rollNumber: 'CO-TY-A-13', year: StudentYear.TY, division: StudentDivision.A },
  { id: 's86', name: 'Ileana D Cruz', mobile: '9876543286', role: UserRole.Student, departmentId: 'c5', rollNumber: 'CO-TY-A-14', year: StudentYear.TY, division: StudentDivision.A },
  { id: 's87', name: 'John Abraham', mobile: '9876543287', role: UserRole.Student, departmentId: 'c5', rollNumber: 'CO-TY-B-15', year: StudentYear.TY, division: StudentDivision.B },
  { id: 's88', name: 'Juhi Chawla', mobile: '9876543288', role: UserRole.Student, departmentId: 'c5', rollNumber: 'CO-TY-B-16', year: StudentYear.TY, division: StudentDivision.B },
  { id: 's89', name: 'Kunal Khemu', mobile: '9876543289', role: UserRole.Student, departmentId: 'c5', rollNumber: 'CO-TY-C-17', year: StudentYear.TY, division: StudentDivision.C },
  { id: 's90', name: 'Kriti Sanon', mobile: '9876543290', role: UserRole.Student, departmentId: 'c5', rollNumber: 'CO-TY-C-18', year: StudentYear.TY, division: StudentDivision.C },
];

export const MOCK_TEACHERS: Teacher[] = [
  { id: 't1', name: 'Mr. Smith', mobile: '8765432109', role: UserRole.Teacher, departments: ['c1', 'c2', 'c5'], teacherCode: '5821', assignedYears: [StudentYear.FY, StudentYear.SY] },
  { id: 't2', name: 'Ms. Jones', mobile: '8765432108', role: UserRole.Teacher, departments: ['c3', 'c4'], teacherCode: '9473', assignedYears: [StudentYear.SY, StudentYear.TY] },
];

export const MOCK_ADMIN: Admin = {
  id: 'a1',
  name: 'Principal ',
  mobile: '7654321098',
  role: UserRole.Admin,
};

export const MOCK_USERS: User[] = [...MOCK_STUDENTS, ...MOCK_TEACHERS, MOCK_ADMIN];

export const MOCK_DEPARTMENTS: Department[] = [
  { id: 'c1', name: 'Mechanical', teacherId: 't1' },
  { id: 'c2', name: 'Civil', teacherId: 't1' },
  { id: 'c3', name: 'ENTC', teacherId: 't2' },
  { id: 'c4', name: 'IT', teacherId: 't2' },
  { id: 'c5', name: 'Computer', teacherId: 't1' },
];

// Generate some mock attendance data for the last 7 days
const today = new Date();
const dates: string[] = [];
for (let i = 6; i >= 0; i--) {
  const d = new Date(today);
  d.setDate(today.getDate() - i);
  dates.push(d.toISOString().split('T')[0]);
}

export const MOCK_ATTENDANCE: AttendanceRecord[] = [];

MOCK_STUDENTS.forEach(student => {
    // Intentionally give student s1 (Aarav Sharma) low attendance to test notifications
    const absentRate = student.id === 's1' ? 0.3 : 0.15;
    const department = MOCK_DEPARTMENTS.find(d => d.id === student.departmentId);
    const teacherIdForDept = department ? department.teacherId : MOCK_TEACHERS[0].id; // Fallback to t1

    const isMechSYB = student.departmentId === 'c1' && student.year === StudentYear.SY && student.division === StudentDivision.B;

    dates.forEach((date) => {
      let status: AttendanceStatus;
      if (isMechSYB) {
        status = AttendanceStatus.Present;
      } else {
        const isAbsent = Math.random() < absentRate;
        status = isAbsent ? AttendanceStatus.Absent : AttendanceStatus.Present;
      }

      MOCK_ATTENDANCE.push({
        id: `att-${student.id}-${date}`,
        studentId: student.id,
        date,
        status,
        markedByTeacherId: teacherIdForDept,
      });
    });
});

export const MOCK_NOTIFICATIONS: Notification[] = [];

// Helper to get short department code
export const getDepartmentCode = (departmentId: string): string => {
  switch (departmentId) {
    case 'c1': return 'ME'; // Mechanical
    case 'c2': return 'CE'; // Civil
    case 'c3': return 'EJ'; // ENTC
    case 'c4': return 'IT'; // Information Technology
    case 'c5': return 'CS'; // Computer Science
    default: return 'DP';   // Diploma
  }
};

// Generates an auto-generated unique password for parents (e.g. ME-849201, CS-492104)
export const getParentPassword = (student: Student): string => {
  const prefix = getDepartmentCode(student.departmentId);
  let hash = 0;
  const str = `${student.rollNumber}-${student.name}-${student.id}`;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  const absVal = Math.abs(hash);
  const numPart = (100000 + (absVal % 900000)).toString();
  return `${prefix}-${numPart}`;
};

// Official MSBTE (Maharashtra State Board of Technical Education) Curriculum Subject Directory
export const getMsbteSubjectsForStudent = (departmentId: string, year: StudentYear): { code: string; name: string }[] => {
  if (departmentId === 'c1') {
    // Mechanical Engineering (ME) - MSBTE I-Scheme
    if (year === StudentYear.FY) {
      return [
        { code: '22103', name: 'Basic Mathematics (BMS)' },
        { code: '22102', name: 'Basic Science - Physics & Chem (BSC)' },
        { code: '22003', name: 'Engineering Graphics (EGR)' },
        { code: '22004', name: 'Engineering Workshop Practice (WKP)' },
        { code: '22203', name: 'Applied Mechanics (AME)' },
      ];
    } else if (year === StudentYear.SY) {
      return [
        { code: '22438', name: 'Theory of Machines (TOM)' },
        { code: '22443', name: 'Mechanical Engineering Measurements (MEM)' },
        { code: '22445', name: 'Fluid Mechanics & Machinery (FMM)' },
        { code: '22446', name: 'Manufacturing Processes (MPR)' },
        { code: '22442', name: 'Thermal Engineering (TEN)' },
      ];
    } else {
      return [
        { code: '22564', name: 'Design of Machine Elements (DME)' },
        { code: '22562', name: 'Power Plant Engineering (PPE)' },
        { code: '22655', name: 'Industrial Hydraulics & Pneumatics (IHP)' },
        { code: '22565', name: 'Metrology & Quality Control (MQC)' },
        { code: '22060', name: 'Capstone Project Execution (CPE)' },
      ];
    }
  } else if (departmentId === 'c5') {
    // Computer Engineering (CO) - MSBTE I-Scheme
    if (year === StudentYear.FY) {
      return [
        { code: '22103', name: 'Basic Mathematics (BMS)' },
        { code: '22101', name: 'English & Communication (ENG)' },
        { code: '22102', name: 'Basic Science (BSC)' },
        { code: '22001', name: 'Fundamentals of ICT (ICT)' },
        { code: '22226', name: 'Programming in C (PCI)' },
      ];
    } else if (year === StudentYear.SY) {
      return [
        { code: '22316', name: 'Object Oriented Programming C++ (OOP)' },
        { code: '22317', name: 'Data Structures Using C (DSU)' },
        { code: '22412', name: 'Java Programming (JPR)' },
        { code: '22413', name: 'Software Engineering (SEN)' },
        { code: '22415', name: 'Database Management Systems (DMS)' },
      ];
    } else {
      return [
        { code: '22516', name: 'Operating Systems (OSY)' },
        { code: '22517', name: 'Advanced Java Programming (AJP)' },
        { code: '22518', name: 'Software Testing (STE)' },
        { code: '22519', name: 'Client Side Scripting Language (CSS)' },
        { code: '22060', name: 'Capstone Project Execution (CPE)' },
      ];
    }
  } else if (departmentId === 'c4') {
    // Information Technology (IT) - MSBTE I-Scheme
    if (year === StudentYear.FY) {
      return [
        { code: '22103', name: 'Basic Mathematics (BMS)' },
        { code: '22101', name: 'English (ENG)' },
        { code: '22001', name: 'Fundamentals of ICT (ICT)' },
        { code: '22226', name: 'Programming in C (PCI)' },
        { code: '22014', name: 'Web Page Designing with HTML (WPD)' },
      ];
    } else if (year === StudentYear.SY) {
      return [
        { code: '22317', name: 'Data Structures (DSU)' },
        { code: '22415', name: 'Database Management Systems (DMS)' },
        { code: '22412', name: 'Java Programming (JPR)' },
        { code: '22414', name: 'Data Communication & Networks (DCC)' },
        { code: '22413', name: 'Software Engineering (SEN)' },
      ];
    } else {
      return [
        { code: '22516', name: 'Operating Systems (OSY)' },
        { code: '22620', name: 'Network & Information Security (NIS)' },
        { code: '22617', name: 'Mobile Application Development (MAD)' },
        { code: '22624', name: 'Cloud Computing (CCO)' },
        { code: '22060', name: 'Capstone Project (CPE)' },
      ];
    }
  } else if (departmentId === 'c2') {
    // Civil Engineering (CE) - MSBTE I-Scheme
    if (year === StudentYear.FY) {
      return [
        { code: '22103', name: 'Basic Mathematics (BMS)' },
        { code: '22102', name: 'Basic Science (BSC)' },
        { code: '22003', name: 'Engineering Graphics (EGR)' },
        { code: '22201', name: 'Construction Materials (CMA)' },
        { code: '22204', name: 'Basic Surveying (BSU)' },
      ];
    } else if (year === StudentYear.SY) {
      return [
        { code: '22303', name: 'Mechanics of Structures (MOS)' },
        { code: '22304', name: 'Building Construction (BCN)' },
        { code: '22305', name: 'Concrete Technology (CTE)' },
        { code: '22401', name: 'Hydraulics (HYD)' },
        { code: '22402', name: 'Theory of Structures (TOS)' },
      ];
    } else {
      return [
        { code: '22502', name: 'Design of Steel & RCC Structures (SSR)' },
        { code: '22503', name: 'Estimating & Costing (EST)' },
        { code: '22504', name: 'Public Health Engineering (PHE)' },
        { code: '22601', name: 'Contracts and Accounts (CAA)' },
        { code: '22060', name: 'Capstone Project (CPE)' },
      ];
    }
  } else {
    // Electronics & Telecommunication (EJ / ENTC) - MSBTE I-Scheme
    if (year === StudentYear.FY) {
      return [
        { code: '22103', name: 'Basic Mathematics (BMS)' },
        { code: '22102', name: 'Basic Science (BSC)' },
        { code: '22003', name: 'Engineering Graphics (EGR)' },
        { code: '22225', name: 'Basic Electronics (BEL)' },
        { code: '22004', name: 'Workshop Practice (WKP)' },
      ];
    } else if (year === StudentYear.SY) {
      return [
        { code: '22320', name: 'Digital Techniques (DTE)' },
        { code: '22334', name: 'Principles of Electronic Communication (PEC)' },
        { code: '22421', name: 'Microcontroller & Applications (MAA)' },
        { code: '22423', name: 'Basic Power Electronics (BPE)' },
        { code: '22428', name: 'Linear Integrated Circuits (LIC)' },
      ];
    } else {
      return [
        { code: '22532', name: 'Embedded Systems (ESY)' },
        { code: '22535', name: 'Microwave & Radar (MWR)' },
        { code: '22643', name: 'Mobile & Wireless Communication (MWC)' },
        { code: '22644', name: 'Optical Network Communication (ONC)' },
        { code: '22060', name: 'Capstone Project (CPE)' },
      ];
    }
  }
};

// Helper to build realistic Term Work records per department and year based on MSBTE syllabus
export const generateTermWorkForStudent = (student: Student): TermWorkRecord => {
  const subjectsConfig = getMsbteSubjectsForStudent(student.departmentId, student.year);

  // Determining evaluating faculty according to department
  let teacherName = 'Mr. Smith';
  let teacherRole = 'Class Teacher & Senior Lecturer';
  let hodName = 'Dr. K. R. Patil (HOD Mechanical)';

  if (student.departmentId === 'c5') {
    teacherName = 'Mr. Smith';
    teacherRole = 'Class Coordinator & Associate Lecturer (Computer Dept)';
    hodName = 'Prof. S. N. Kulkarni (HOD Computer Engineering)';
  } else if (student.departmentId === 'c2') {
    teacherName = 'Mr. Smith';
    teacherRole = 'Class Coordinator & Structural Lab Head (Civil Dept)';
    hodName = 'Dr. V. B. Shinde (HOD Civil Engineering)';
  } else if (student.departmentId === 'c3') {
    teacherName = 'Ms. Jones';
    teacherRole = 'Class Teacher & Electronics Lab In-Charge';
    hodName = 'Dr. A. P. Joshi (HOD ENTC Engineering)';
  } else if (student.departmentId === 'c4') {
    teacherName = 'Ms. Jones';
    teacherRole = 'Class Coordinator (Information Technology)';
    hodName = 'Prof. M. R. Deshmukh (HOD Information Technology)';
  }

  const isTopStudent = student.id === 's91' || student.id === 's128' || student.id === 's2';
  const isAarav = student.id === 's1';

  const subjects: TermWorkSubject[] = subjectsConfig.map((sub, idx) => {
    const totalExp = 10;
    const completedExp = isAarav ? (idx === 0 ? 6 : 7) : (isTopStudent ? 10 : Math.min(10, 8 + (idx % 3)));
    const totalAss = 5;
    const submittedAss = isAarav ? 3 : (isTopStudent ? 5 : 4);
    const assScore = submittedAss * (isTopStudent ? 24 : 20); // out of 125
    const maxAssScore = 125;

    return {
      subjectCode: sub.code,
      subjectName: sub.name,
      assignments: {
        total: totalAss,
        submitted: submittedAss,
        score: assScore,
        maxScore: maxAssScore,
      },
      manual: {
        totalExperiments: totalExp,
        completedExperiments: completedExp,
        status: completedExp === 10 ? 'Completed' : (completedExp >= 7 ? 'Pending Verification' : 'Incomplete'),
      },
      notebook: {
        checked: completedExp >= 8,
        lastCheckedDate: '2026-10-22',
        remarks: completedExp >= 8 
          ? 'MSBTE index verified, diagrams neat, regular attendance.' 
          : 'Pending signature on experiment 8 and 9 write-ups.',
      },
      microProject: {
        title: `${sub.name.split('(')[0].trim()} Application & Prototype Model`,
        guideTeacher: teacherName,
        status: isAarav ? 'In Progress' : 'Approved',
        marks: isAarav ? 18 : (isTopStudent ? 25 : 22),
        maxMarks: 25,
      },
      viva: {
        obtained: isAarav ? 15 : (isTopStudent ? 24 : 21),
        maxMarks: 25,
        feedback: isAarav 
          ? 'Satisfactory conceptual grasp, needs to revise laboratory instrumentation questions.' 
          : 'Excellent viva voce response, thorough technical clarity on MSBTE practical syllabus.',
      },
      oral: {
        obtained: isAarav ? 16 : (isTopStudent ? 25 : 22),
        maxMarks: 25,
      },
    };
  });

  return {
    id: `tw-${student.id}`,
    studentId: student.id,
    subjects,
    overallRemarks: isAarav 
      ? 'Needs improvement in laboratory manual submissions and attendance before final MSBTE term end.' 
      : 'Regular, consistent performance in practical, tutorial sessions and continuous MSBTE assessment.',
    eligibilityForExam: isAarav ? 'Provisional' : 'Eligible',
    evaluatedByTeacherName: teacherName,
    teacherDesignation: teacherRole,
    verifiedByHodName: hodName,
    evaluationDate: '2026-10-25',
  };
};

export const MOCK_TERM_WORK: TermWorkRecord[] = MOCK_STUDENTS.map(student => generateTermWorkForStudent(student));

export const MOCK_APPLICATIONS: StudentApplication[] = [
  {
    id: 'app-1',
    studentId: 's91',
    studentName: 'Aditya Mahamulkar',
    rollNumber: 'ME-SY-B-01',
    departmentId: 'c1',
    type: 'OD / Event Permission',
    subject: 'State Level Technical Paper Presentation at COEP Pune',
    reason: 'Representing college in Mechatronics Design competition on 28th and 29th Oct.',
    fromDate: '2026-10-28',
    toDate: '2026-10-29',
    appliedDate: '2026-10-24',
    status: 'Approved',
    reviewedBy: 'Mr. Smith (HOD Mechanical)',
    remarks: 'Approved. Official on-duty attendance granted for competition days.',
  },
  {
    id: 'app-2',
    studentId: 's1',
    studentName: 'Aarav Sharma',
    rollNumber: 'ME-FY-A-01',
    departmentId: 'c1',
    type: 'Medical Leave',
    subject: 'Medical leave due to viral fever',
    reason: 'Under medical treatment from 18th to 21st Oct. Attached doctor prescription.',
    fromDate: '2026-10-18',
    toDate: '2026-10-21',
    appliedDate: '2026-10-22',
    status: 'Approved',
    reviewedBy: 'Mr. Smith (Faculty Advisor)',
    remarks: 'Medical certificate verified. 4 days considered for condonation.',
  },
  {
    id: 'app-3',
    studentId: 's128',
    studentName: 'Pushkraj Mahendra Deshmukh',
    rollNumber: 'ME-SY-B-38',
    departmentId: 'c1',
    type: 'Bonafide Certificate',
    subject: 'Application for Bonafide Certificate for National Scholarship Portal',
    reason: 'Required for state government diploma freeship renewal application.',
    fromDate: '2026-10-26',
    toDate: '2026-10-26',
    appliedDate: '2026-10-26',
    status: 'Approved',
    reviewedBy: 'Principal Office',
    remarks: 'Certificate issued and ready for collection from Student Section counter 2.',
  },
  {
    id: 'app-4',
    studentId: 's73',
    studentName: 'Chetan Gupta',
    rollNumber: 'CO-FY-A-01',
    departmentId: 'c5',
    type: 'Leave Application',
    subject: 'Family function leave',
    reason: 'Attending elder sister marriage ceremony in hometown.',
    fromDate: '2026-11-02',
    toDate: '2026-11-05',
    appliedDate: '2026-10-27',
    status: 'Pending',
    reviewedBy: 'Ms. Jones (HOD Computer)',
    remarks: 'Under review by class teacher.',
  },
  {
    id: 'app-5',
    studentId: 's3',
    studentName: 'Arjun Reddy',
    rollNumber: 'ME-FY-B-03',
    departmentId: 'c1',
    type: 'Railway / Bus Concession',
    subject: 'Quarterly MSRTC Bus Pass concession endorsement',
    reason: 'Daily travel concession from Shirur to College campus.',
    fromDate: '2026-11-01',
    toDate: '2027-01-31',
    appliedDate: '2026-10-25',
    status: 'Pending',
    remarks: 'Awaiting route verification stamp.',
  }
];