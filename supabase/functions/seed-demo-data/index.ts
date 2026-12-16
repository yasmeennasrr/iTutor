import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const demoPassword = "iLearnDemo2026!";
const seedName = "ilearn-demo-v1";
const curricula = [
  "Egyptian Thanaweya Amma",
  "Cambridge IGCSE / A-Level",
  "International Baccalaureate",
  "American Diploma / SAT",
  "Canadian curriculum",
  "French Baccalauréat",
  "German Abitur",
  "IELTS / TOEFL",
] as const;
const grades = ["Grade 9", "Grade 10", "Grade 11", "Grade 12", "A-Level Year 1", "A-Level Year 2"] as const;
const studentNames = [
  "Amira Hassan", "Adam Farouk", "Salma Nabil", "Omar Khalil", "Nour Adel",
  "Youssef Samir", "Laila Mahmoud", "Karim Amin", "Mariam Fathy", "Ziad Ibrahim",
  "Jana Mostafa", "Tarek Saeed", "Farida Hossam", "Malak Sherif", "Ali Mansour",
  "Nadine Riad", "Hassan Younis", "Lina Kamal", "Seif Ezzat", "Habiba Ashraf",
  "Mina George", "Dina Tamer", "Yara Sameh", "Fady Nasser", "Nada Wael",
  "Khaled Emad", "Aya Samir", "Ola Medhat", "Hana Hany", "Bassem Fawzy",
  "Rana Essam", "Mostafa Reda", "Maha Atef", "Nouran Magdy", "Yassin Adel",
  "Farah Zaki", "Malik Hatem", "Reem Sherif", "Alyaa Samir",
];

const teacherSeeds = [
  { email: "teacher01@demo.ilearn.test", name: "Dr. Laila Farouk", bio: "Physics teacher helping secondary students build strong intuition in mechanics, electricity, and waves through worked examples and clear visual explanations.", verification_status: "verified" },
  { email: "teacher02@demo.ilearn.test", name: "Mr. Karim Youssef", bio: "Mathematics teacher focused on algebra, functions, and exam technique for IGCSE, A-Level, and SAT students.", verification_status: "verified" },
  { email: "teacher03@demo.ilearn.test", name: "Ms. Mariam Nabil", bio: "English teacher supporting close reading, academic writing, and confident exam responses across international curricula.", verification_status: "verified" },
  { email: "teacher04@demo.ilearn.test", name: "Dr. Salma Hassan", bio: "Chemistry teacher who connects molecular models to calculations and practical exam questions.", verification_status: "verified" },
  { email: "teacher05@demo.ilearn.test", name: "Mr. Tarek Mahmoud", bio: "Physics instructor specializing in mechanics, waves, and circuit analysis for senior secondary learners.", verification_status: "verified" },
  { email: "teacher06@demo.ilearn.test", name: "Dr. Hala Amin", bio: "Biology instructor covering cell biology, ecology, and experimental skills with structured revision plans.", verification_status: "verified" },
  { email: "teacher07@demo.ilearn.test", name: "Mr. Youssef Adel", bio: "Mathematics tutor specializing in functions, trigonometry, and timed entrance-exam practice.", verification_status: "verified" },
  { email: "teacher08@demo.ilearn.test", name: "Ms. Nour El Sherif", bio: "Humanities and English teacher helping learners interpret texts, develop arguments, and prepare polished written responses.", verification_status: "verified" },
  { email: "teacher09@demo.ilearn.test", name: "Dr. Farah Sami", bio: "Chemistry teacher making equilibrium, bonding, and quantitative chemistry accessible through step-by-step problem solving.", verification_status: "verified" },
  { email: "teacher10@demo.ilearn.test", name: "Mr. Adam Fawzy", bio: "Prospective biology teacher with secondary classroom experience and a focus on practical investigation skills.", verification_status: "under_review" },
  { email: "teacher11@demo.ilearn.test", name: "Ms. Salma Riad", bio: "Prospective English teacher with experience supporting academic writing and reading comprehension.", verification_status: "under_review" },
  { email: "teacher12@demo.ilearn.test", name: "Dr. Mina Hatem", bio: "Prospective mathematics teacher specializing in functions and algebra for senior secondary students.", verification_status: "under_review" },
];

type AuthUserRecord = { id: string; email?: string; user_metadata?: Record<string, unknown>; app_metadata?: Record<string, unknown> };
type Topic = { title: string; summary: string; points: string[] };
type CourseSeed = {
  teacher: number;
  title: string;
  curriculum: string;
  grade: string;
  subject: string;
  description: string;
  topics: [Topic, Topic, Topic];
  delivery?: "recorded" | "hybrid" | "live_only";
};
const topic = (title: string, summary: string, points: string[]): Topic => ({ title, summary, points });
const courses: CourseSeed[] = [
  { teacher: -1, title: "Thanaweya Biology: Cells and Organization", curriculum: curricula[0], grade: "Grade 12", subject: "Biology", description: "A focused revision course on cell structures, membrane transport, and how specialized cells support the organization of living systems.", topics: [topic("Cell structures and functions", "Relate organelle structure to the jobs performed by a eukaryotic cell.", ["The nucleus stores genetic information.", "Mitochondria release usable energy through respiration.", "Ribosomes assemble proteins."]), topic("Membranes and transport", "Compare diffusion, osmosis, and active transport across selectively permeable membranes.", ["Diffusion follows a concentration gradient.", "Osmosis describes water movement across a selectively permeable membrane.", "Active transport requires energy."]), topic("Specialized cells", "Explain how cell adaptations support a specific role in an organism.", ["A red blood cell has a biconcave shape.", "Root hair cells increase surface area.", "Ciliated cells move material along epithelial surfaces."])] },
  { teacher: -1, title: "IGCSE Biology: Genetics and Inheritance", curriculum: curricula[1], grade: "Grade 10", subject: "Biology", description: "Understand DNA, genes, alleles, inheritance patterns, and how to interpret genetic crosses and variation questions.", topics: [topic("DNA, genes, and chromosomes", "Trace the relationship between DNA, genes, chromosomes, and inherited characteristics.", ["Genes are sections of DNA.", "Chromosomes contain many genes.", "Alleles are alternative forms of a gene."]), topic("Monohybrid inheritance", "Use Punnett squares to predict genotype and phenotype ratios.", ["A dominant allele can mask a recessive allele.", "A heterozygous genotype contains two different alleles.", "Each parent contributes one allele."]), topic("Variation and selection", "Connect inherited variation with natural selection in changing environments.", ["Variation can be inherited.", "Selection changes the frequency of advantageous alleles.", "Populations evolve over generations."])] },
  { teacher: -1, title: "IB Biology: Human Physiology Foundations", curriculum: curricula[2], grade: "Grade 11", subject: "Biology", description: "Explore digestion, gas exchange, and circulation while linking biological structure to homeostasis and evidence from experiments.", delivery: "hybrid", topics: [topic("Digestion and absorption", "Follow the movement and breakdown of food through the digestive system.", ["Enzymes hydrolyze large molecules.", "Villi increase absorptive surface area.", "Nutrients enter blood or lymph for transport."]), topic("Gas exchange", "Explain how ventilation and alveolar structure support gas exchange.", ["Alveoli provide a large surface area.", "Thin walls shorten diffusion distance.", "Ventilation maintains concentration gradients."]), topic("Circulation and homeostasis", "Describe how the heart and blood vessels maintain transport and stable internal conditions.", ["Arteries carry blood away from the heart.", "Capillaries enable exchange with tissues.", "Negative feedback helps regulate internal conditions."])] },
  { teacher: 1, title: "IGCSE Physics: Forces and Motion", curriculum: curricula[1], grade: "Grade 10", subject: "Physics", description: "Build confidence with speed, acceleration, distance-time graphs, resultant forces, and Newton's laws using exam-style worked examples.", topics: [topic("Speed and acceleration", "Calculate motion quantities and interpret how velocity changes over time.", ["Speed is distance divided by time.", "Acceleration is change in velocity per unit time.", "Units must be consistent."]), topic("Motion graphs", "Read gradients and areas on distance-time and velocity-time graphs.", ["A distance-time gradient represents speed.", "A velocity-time gradient represents acceleration.", "Area under a velocity-time graph represents displacement."]), topic("Resultant force", "Use Newton's laws to connect resultant force, mass, and acceleration.", ["Balanced forces produce no acceleration.", "F = ma for a resultant force.", "Action-reaction forces act on different bodies."])] },
  { teacher: 1, title: "IGCSE Physics: Electricity and Circuits", curriculum: curricula[1], grade: "Grade 11", subject: "Physics", description: "Revise current, potential difference, resistance, series and parallel circuits, and safe interpretation of circuit diagrams.", topics: [topic("Current and charge", "Relate current to charge flow and time in a circuit.", ["Current is charge per unit time.", "Conventional current flows from positive to negative.", "Charge is measured in coulombs."]), topic("Potential difference and resistance", "Apply the relationship between voltage, current, and resistance.", ["V = IR for an ohmic conductor at constant conditions.", "Resistance is measured in ohms.", "A steeper I-V relationship can indicate lower resistance."]), topic("Series and parallel circuits", "Compare how current and potential difference behave in common circuit arrangements.", ["Current is the same at all points in a series loop.", "Parallel branches share the supply potential difference.", "Adding parallel branches reduces total resistance."])] },
  { teacher: 1, title: "A-Level Physics: Mechanics and Momentum", curriculum: curricula[1], grade: "A-Level Year 1", subject: "Physics", description: "Develop mechanics problem-solving through vectors, projectile motion, Newton's laws, momentum, and conservation in collisions.", delivery: "live_only", topics: [topic("Vectors and projectiles", "Resolve motion into independent horizontal and vertical components.", ["Horizontal acceleration is often zero.", "Vertical motion is accelerated by gravity.", "Resolve vectors before substituting values."]), topic("Momentum and impulse", "Connect force, time, and change in momentum.", ["Momentum is mass multiplied by velocity.", "Impulse equals change in momentum.", "Momentum is conserved in an isolated system."]), topic("Collisions", "Apply conservation laws and distinguish elastic from inelastic collisions.", ["Total momentum is conserved.", "Kinetic energy may be transferred to other forms.", "Choose a consistent positive direction."])] },
  { teacher: 2, title: "A-Level Mathematics: Pure Mathematics I", curriculum: curricula[1], grade: "A-Level Year 1", subject: "Mathematics", description: "A structured introduction to functions, algebraic manipulation, coordinate geometry, and differentiation for A-Level examinations.", topics: [topic("Functions and transformations", "Use function notation, domains, ranges, and graph transformations.", ["A domain describes allowed inputs.", "A range describes possible outputs.", "Transformations change graph position or shape."]), topic("Coordinate geometry", "Find gradients, equations of lines, and intersections from coordinates.", ["Gradient is change in y divided by change in x.", "Parallel lines have equal gradients.", "Substitution can verify an intersection."]), topic("Differentiation", "Interpret a derivative as gradient and apply basic differentiation rules.", ["The power rule reduces the exponent by one.", "A derivative describes an instantaneous rate of change.", "Stationary points occur where the derivative is zero."])] },
  { teacher: 2, title: "IGCSE Mathematics: Algebra and Equations", curriculum: curricula[1], grade: "Grade 10", subject: "Mathematics", description: "Practice simplifying expressions, factorising quadratics, solving equations, and checking solutions with substitution.", topics: [topic("Algebraic expressions", "Simplify expressions by collecting like terms and applying index rules.", ["Only like terms can be combined.", "Multiplication distributes over brackets.", "Negative signs must be carried carefully."]), topic("Linear equations", "Solve one-variable equations while maintaining equality at each step.", ["Perform the same operation on both sides.", "Clear fractions systematically.", "Substitute the answer back to check."]), topic("Quadratics", "Factorise and solve quadratic equations in familiar forms.", ["A factor pair multiplies to the constant term.", "The zero-product rule sets each factor to zero.", "A graph can show the roots as x-intercepts."])] },
  { teacher: 2, title: "SAT Mathematics: Problem Solving and Data", curriculum: curricula[3], grade: "Grade 11", subject: "Mathematics", description: "Prepare for SAT mathematics with linear models, ratios, percentages, data interpretation, and efficient timed strategies.", topics: [topic("Ratios and percentages", "Translate proportional relationships into equations and compare percentage changes.", ["Convert a percent to a decimal before multiplying.", "Keep the reference quantity clear.", "A percent increase and decrease are not symmetric."]), topic("Linear models", "Represent a relationship with a linear equation and interpret its parameters.", ["Slope describes rate of change.", "The intercept gives the value at zero input.", "Units help interpret each parameter."]), topic("Data and statistics", "Compare distributions using center, spread, and evidence from a graph.", ["The median is resistant to outliers.", "Range measures the difference between extremes.", "Read the axis scale before estimating."])] },
  { teacher: 3, title: "IGCSE English: Reading and Writing Skills", curriculum: curricula[1], grade: "Grade 10", subject: "English", description: "Strengthen reading comprehension, inference, evidence selection, paragraph structure, and precise written expression.", topics: [topic("Reading for meaning", "Identify explicit information and make supported inferences from a text.", ["An inference must be grounded in textual clues.", "Distinguish fact from a narrator's opinion.", "Use concise evidence."]), topic("Paragraph development", "Build clear analytical paragraphs around a claim, evidence, and explanation.", ["Lead with a focused point.", "Integrate a short quotation or detail.", "Explain how the evidence supports the point."]), topic("Editing for accuracy", "Improve sentence boundaries, punctuation, and word choice.", ["Check subject-verb agreement.", "Use punctuation to clarify sentence structure.", "Prefer precise verbs to vague wording."])] },
  { teacher: 3, title: "IELTS Academic: Reading Strategies", curriculum: curricula[7], grade: "Grade 12", subject: "English", description: "Practice skimming, scanning, locating evidence, paraphrase recognition, and pacing for IELTS Academic reading tasks.", topics: [topic("Skimming and scanning", "Choose a fast reading strategy based on whether the task asks for gist or a detail.", ["Skim headings for structure.", "Scan for names, dates, and key terms.", "Return to context before selecting an answer."]), topic("Paraphrase recognition", "Match a question's meaning to equivalent wording in a passage.", ["Look for synonyms and changed sentence structure.", "Avoid matching a word without checking its meaning.", "Use surrounding sentences to confirm."]), topic("Evidence and timing", "Locate supporting evidence and manage the reading section efficiently.", ["Answer from the passage, not outside knowledge.", "Mark difficult items and return if time remains.", "Transfer answers carefully."])] },
  { teacher: 3, title: "SAT English: Grammar and Rhetoric", curriculum: curricula[3], grade: "Grade 11", subject: "English", description: "Review punctuation, sentence boundaries, transitions, concision, and rhetorical purpose for SAT reading and writing.", topics: [topic("Sentence boundaries", "Distinguish independent clauses and select punctuation that joins them correctly.", ["A comma alone cannot join two independent clauses.", "A semicolon can join related independent clauses.", "A period can separate complete thoughts."]), topic("Transitions and logic", "Choose transitions that express the actual relationship between ideas.", ["Contrast requires a contrast transition.", "Cause and result should not be confused.", "Read both linked sentences together."]), topic("Concision and purpose", "Remove repetition while preserving the writer's intended meaning.", ["Retain the most precise wording.", "Avoid adding unsupported detail.", "Match a rhetorical choice to the text's purpose."])] },
  { teacher: 4, title: "IGCSE Chemistry: Organic Chemistry Basics", curriculum: curricula[1], grade: "Grade 11", subject: "Chemistry", description: "Study carbon compounds, homologous series, structural formulae, reactions, and the naming patterns used in IGCSE chemistry.", topics: [topic("Hydrocarbons", "Compare alkanes and alkenes using bonding and general reaction patterns.", ["Alkanes contain only single carbon-carbon bonds.", "Alkenes contain a carbon-carbon double bond.", "Bromine water can test for unsaturation."]), topic("Functional groups", "Recognize common functional groups and connect them to compound families.", ["A functional group influences chemical reactions.", "Displayed formulae show bonds explicitly.", "Use the longest carbon chain for basic naming."]), topic("Polymerization", "Explain addition polymerization using alkene monomers.", ["The double bond opens during addition polymerization.", "Many monomers form a repeating polymer unit.", "The repeating unit preserves the monomer atoms."])] },
  { teacher: 4, title: "Thanaweya Chemistry: Stoichiometry and Solutions", curriculum: curricula[0], grade: "Grade 12", subject: "Chemistry", description: "Connect balanced equations to mole calculations, concentration, limiting reactants, and quantitative solution problems.", topics: [topic("The mole and equations", "Use balanced chemical equations to compare reacting amounts.", ["Balance atoms before calculating.", "Coefficients give mole ratios.", "Show units at each step."]), topic("Concentration", "Calculate concentration from amount of solute and solution volume.", ["Convert volume to dm³ when needed.", "Concentration is amount per volume.", "Check whether the question asks for moles or concentration."]), topic("Limiting reactants", "Identify the reactant that is used up first and calculate product yield.", ["Compare available amounts with the equation ratio.", "The limiting reactant controls theoretical yield.", "Actual yield is usually no greater than theoretical yield."])] },
  { teacher: 4, title: "IB Chemistry: Bonding and Equilibrium", curriculum: curricula[2], grade: "Grade 12", subject: "Chemistry", description: "Link structure and bonding to material properties, then interpret how concentration, pressure, and temperature affect equilibrium.", topics: [topic("Covalent bonding and shape", "Use electron domains to reason about simple molecular shapes and polarity.", ["Shared electron pairs form covalent bonds.", "Lone pairs influence molecular shape.", "Polarity depends on bond polarity and geometry."]), topic("Intermolecular forces", "Compare intermolecular attractions and relate them to physical properties.", ["Hydrogen bonding is a strong dipole interaction.", "Stronger attractions often raise boiling point.", "Separate intermolecular forces from covalent bonds."]), topic("Dynamic equilibrium", "Predict the effect of a changed condition on an equilibrium system.", ["Forward and reverse reactions continue at equal rates.", "A system responds to oppose a change.", "A catalyst changes rate but not equilibrium position."])] },
  { teacher: 5, title: "Thanaweya Physics: Mechanics and Energy", curriculum: curricula[0], grade: "Grade 12", subject: "Physics", description: "Revise motion, Newton's laws, work, power, and conservation of energy through structured exam questions.", topics: [topic("Kinematics", "Use equations of motion for constant acceleration and check units.", ["Define a positive direction.", "Separate knowns and unknowns.", "Use a motion equation that contains the target quantity."]), topic("Work and power", "Calculate work done and power transferred in mechanical systems.", ["Work is force multiplied by displacement in the force direction.", "Power is energy transferred per unit time.", "Joules and watts are the SI units."]), topic("Energy conservation", "Track transfers between kinetic, gravitational, and other energy stores.", ["Energy is conserved in a closed system.", "Some energy may be dissipated to surroundings.", "State the system boundary clearly."])] },
  { teacher: 5, title: "A-Level Physics: Waves and Superposition", curriculum: curricula[1], grade: "A-Level Year 2", subject: "Physics", description: "Understand wave quantities, phase, superposition, standing waves, and how to interpret interference patterns.", topics: [topic("Wave quantities", "Relate frequency, wavelength, speed, and period.", ["Wave speed equals frequency multiplied by wavelength.", "Frequency is measured in hertz.", "Period is the reciprocal of frequency."]), topic("Superposition", "Use phase and path difference to explain constructive and destructive interference.", ["In-phase waves reinforce.", "Antiphase waves cancel in ideal conditions.", "Path difference can determine phase difference."]), topic("Standing waves", "Identify nodes and antinodes and connect them to boundary conditions.", ["Nodes have zero displacement.", "Antinodes have maximum displacement.", "Allowed wavelengths depend on the system length."])] },
  { teacher: 5, title: "IB Physics: Electric Fields and Circuits", curriculum: curricula[2], grade: "Grade 12", subject: "Physics", description: "Explore electric potential, fields, circuit behavior, and experimental reasoning with IB-style data and explanations.", delivery: "hybrid", topics: [topic("Electric fields", "Represent the force direction on a positive test charge and compare field patterns.", ["Field direction follows the force on a positive test charge.", "Closer field lines indicate stronger field.", "Like charges repel and unlike charges attract."]), topic("Potential difference", "Interpret potential difference as energy transferred per unit charge.", ["Potential difference is energy per charge.", "A volt equals a joule per coulomb.", "Circuit measurements depend on meter placement."]), topic("Circuit analysis", "Apply conservation of charge and energy to simple circuit loops.", ["Current is conserved at a junction.", "Potential changes sum around a closed loop.", "Internal resistance can reduce terminal voltage."])] },
  { teacher: 6, title: "A-Level Biology: Enzymes and Metabolism", curriculum: curricula[1], grade: "A-Level Year 1", subject: "Biology", description: "Analyze enzyme action, active-site specificity, reaction rates, and the effects of environmental conditions on metabolism.", topics: [topic("Enzyme structure and action", "Explain how substrate binding and enzyme structure support catalysis.", ["The active site is complementary to the substrate.", "Enzymes lower activation energy.", "Enzymes are not used up in reactions."]), topic("Factors affecting rate", "Interpret how temperature, pH, and concentration affect enzyme-controlled reactions.", ["Rate rises with substrate concentration until saturation.", "Extreme pH can change active-site shape.", "High temperature can denature the enzyme."]), topic("Metabolic pathways", "Describe how enzyme-controlled steps form regulated pathways.", ["Products can become substrates for later steps.", "Feedback can regulate a pathway.", "Compartmentalization supports control."])] },
  { teacher: 6, title: "IB Biology: Ecology and Conservation", curriculum: curricula[2], grade: "Grade 11", subject: "Biology", description: "Study populations, energy transfer, ecosystem interactions, sampling methods, and conservation decisions using evidence.", topics: [topic("Populations and communities", "Distinguish populations, communities, and ecosystems while interpreting interactions.", ["A population contains one species in an area.", "A community includes interacting populations.", "Abiotic factors shape distribution."]), topic("Energy flow", "Trace energy through trophic levels and explain why transfer is inefficient.", ["Producers convert light energy into chemical energy.", "Energy is lost as heat and waste.", "Food webs show interconnected feeding relationships."]), topic("Sampling and conservation", "Use representative sampling and evaluate conservation evidence.", ["Random sampling reduces selection bias.", "Repeat samples improve reliability.", "Conservation decisions balance evidence and constraints."])] },
  { teacher: 6, title: "IGCSE Biology: Enzymes and Nutrition", curriculum: curricula[1], grade: "Grade 9", subject: "Biology", description: "Learn how digestive enzymes break down food molecules and how nutrients are absorbed and used by the body.", topics: [topic("Food molecules", "Identify the roles of carbohydrates, proteins, and lipids in the diet.", ["Carbohydrates provide energy.", "Proteins support growth and repair.", "Lipids store energy and form membranes."]), topic("Digestive enzymes", "Match enzymes to substrates and products in digestion.", ["Amylase acts on starch.", "Proteases act on proteins.", "Lipases act on lipids."]), topic("Absorption and health", "Explain how the small intestine supports absorption and balanced nutrition.", ["Villi increase surface area.", "A balanced diet supplies essential nutrients.", "Water is absorbed along the digestive tract."])] },
  { teacher: 7, title: "SAT Mathematics: Advanced Problem Solving", curriculum: curricula[3], grade: "Grade 12", subject: "Mathematics", description: "Practice multi-step algebra, nonlinear relationships, ratios, and efficient checking strategies for SAT mathematics.", topics: [topic("Systems of equations", "Solve simultaneous equations and interpret a solution as an intersection.", ["Substitution replaces one variable using an equivalent expression.", "Elimination combines equations to remove a variable.", "Check the ordered pair in both equations."]), topic("Exponential relationships", "Interpret exponential growth and compare it with linear change.", ["A constant multiplier indicates exponential change.", "A constant difference indicates linear change.", "Use the model's initial value and rate carefully."]), topic("Modeling and estimation", "Translate a word problem into a model and assess whether an answer is reasonable.", ["Define variables before writing equations.", "Estimate to catch arithmetic errors.", "Check the answer against units and context."])] },
  { teacher: 7, title: "Thanaweya Mathematics: Trigonometry and Functions", curriculum: curricula[0], grade: "Grade 12", subject: "Mathematics", description: "Revise trigonometric relationships, function notation, transformations, and equation solving for Thanaweya examinations.", topics: [topic("Trigonometric ratios", "Apply sine, cosine, and tangent to right-triangle problems.", ["Label the sides relative to the angle.", "Use degrees or radians as specified.", "Round only at the final step."]), topic("Functions and graphs", "Read domain, range, intercepts, and transformations from a function graph.", ["An x-intercept occurs where the output is zero.", "A vertical shift changes the output values.", "State excluded inputs when a denominator is zero."]), topic("Trigonometric equations", "Solve basic trigonometric equations over a stated interval.", ["Use reference angles.", "Include all solutions in the interval.", "Check solutions in the original equation."])] },
  { teacher: 7, title: "Canadian Mathematics: Functions and Modeling", curriculum: curricula[4], grade: "Grade 11", subject: "Mathematics", description: "Connect function representations to real-world models and strengthen algebraic, graphical, and numerical reasoning.", topics: [topic("Function representations", "Move between tables, graphs, equations, and contextual descriptions.", ["Each input has one output for a function.", "A table can reveal a pattern or rate.", "Use labels to keep context visible."]), topic("Linear and quadratic models", "Compare linear and quadratic change and interpret model parameters.", ["Linear first differences are constant.", "Quadratic second differences are constant.", "A model is useful only within a suitable domain."]), topic("Model evaluation", "Assess a model's assumptions and communicate a conclusion with units.", ["Check the scale and units.", "Identify extrapolation beyond observed data.", "Explain limitations as well as results."])] },
  { teacher: 8, title: "French Baccalauréat: Text Analysis and Argument", curriculum: curricula[5], grade: "Grade 12", subject: "English", description: "Build transferable close-reading and essay skills through theme analysis, evidence selection, and a coherent argument structure.", topics: [topic("Reading for theme", "Track how a text develops a central idea through details and structure.", ["Themes recur through images and choices.", "Narrative perspective shapes information.", "Support interpretation with precise evidence."]), topic("Argument structure", "Organize an essay around a clear thesis and connected analytical points.", ["A thesis answers the task directly.", "Each paragraph advances one part of the argument.", "Transitions show logical relationships."]), topic("Evidence and style", "Integrate textual evidence and revise for clarity and formal register.", ["Introduce evidence in context.", "Explain rather than merely quote.", "Use varied, controlled sentence structures."])] },
  { teacher: 8, title: "German Abitur: Academic Reading and Writing", curriculum: curricula[6], grade: "Grade 12", subject: "English", description: "Practice analytical reading, evidence-based writing, and clear organization for upper-secondary academic examinations.", topics: [topic("Analytical reading", "Identify an author's claim, supporting reasoning, and perspective.", ["Separate the main claim from examples.", "Notice tone and audience.", "Check whether evidence supports the claim."]), topic("Comparative writing", "Compare two texts using a consistent point of comparison.", ["Organize by shared themes or criteria.", "Use evidence from both texts.", "Explain meaningful similarities and differences."]), topic("Revision and accuracy", "Edit an argument for precision, cohesion, and grammatical control.", ["Keep tense consistent.", "Use explicit references between ideas.", "Read each sentence for clarity."])] },
  { teacher: 4, title: "Canadian Chemistry: Bonding and Reactions", curriculum: curricula[4], grade: "Grade 12", subject: "Chemistry", description: "Review chemical bonding, reaction types, balancing equations, and quantitative reasoning for senior secondary chemistry.", delivery: "live_only", topics: [topic("Atomic structure and bonding", "Relate valence electrons to ionic and covalent bonding.", ["Ions form by electron transfer.", "Covalent bonds share electron pairs.", "Formulae reflect charge balance or atom ratios."]), topic("Reaction equations", "Classify common reactions and balance equations using atom conservation.", ["Atoms are conserved in chemical change.", "Coefficients change amounts, not formula identities.", "Check every element on both sides."]), topic("Quantitative reactions", "Use mole ratios to connect reactant amounts to product amounts.", ["Balance before calculating.", "Convert mass to moles with molar mass.", "Identify the limiting reactant."])] },
  { teacher: 4, title: "German Abitur Chemistry: Equilibrium and Acids", curriculum: curricula[6], grade: "Grade 12", subject: "Chemistry", description: "Develop a sound model of dynamic equilibrium, acid-base behavior, and quantitative interpretation of chemical systems.", delivery: "live_only", topics: [topic("Dynamic equilibrium", "Explain equal forward and reverse rates in a closed system.", ["Concentrations remain constant at equilibrium.", "The reaction has not stopped.", "Changing conditions can shift equilibrium."]), topic("Acids and bases", "Compare acid-base models and interpret pH as a measure related to hydrogen ions.", ["Strong acids ionize extensively.", "Neutralization forms water and a salt in common reactions.", "A one-unit pH change represents a tenfold change."]), topic("Equilibrium reasoning", "Use qualitative evidence and equilibrium expressions to predict system behavior.", ["Temperature can change the equilibrium constant.", "Concentration changes affect the reaction quotient.", "State assumptions when approximating."])] },
  { teacher: -1, title: "Thanaweya Biology: Cell Structure Foundations", curriculum: curricula[0], grade: "Grade 11", subject: "Biology", description: "Explore cell structures, membrane transport and the organization of living organisms through introductory examples.", topics: [topic("Cell structures", "Identify the functions of common cell organelles.", ["The nucleus contains genetic material.","Ribosomes synthesize proteins.","Mitochondria release energy through respiration."]), topic("Membrane transport", "Compare diffusion, osmosis and active transport.", ["Diffusion moves particles down a concentration gradient.","Osmosis is the movement of water across a partially permeable membrane.","Active transport requires energy."]), topic("Levels of organization", "Connect cells to tissues, organs and organ systems.", ["Similar cells can form tissues.","Organs contain different tissues.","Organ systems work together."])] },
  { teacher: 3, title: "Thanaweya Chemistry: Atomic Structure Foundations", curriculum: curricula[0], grade: "Grade 11", subject: "Chemistry", description: "Build introductory chemistry skills by studying atomic structure, the periodic table and simple chemical bonding.", topics: [topic("Atoms and isotopes", "Describe protons, neutrons, electrons and isotopes.", ["Protons have positive charge.","Isotopes have the same proton number.","Electrons have negative charge."]), topic("Periodic patterns", "Read groups and periods in the periodic table.", ["Groups are vertical columns.","Periods are horizontal rows.","Elements in a group often have similar properties."]), topic("Chemical bonding", "Compare ionic and covalent bonding.", ["Ionic bonding involves attraction between oppositely charged ions.","Covalent bonds involve shared electrons.","Valence electrons participate in bonding."])] },
  { teacher: 1, title: "Thanaweya Mathematics: Algebra Foundations", curriculum: curricula[0], grade: "Grade 11", subject: "Mathematics", description: "Develop Grade 11 algebra skills with linear equations, functions and graphical representations.", topics: [topic("Linear equations", "Solve equations using equivalent operations.", ["Apply the same operation to both sides.","Collect like terms.","Check solutions by substitution."]), topic("Functions", "Interpret input, output and function notation.", ["A function assigns one output to each input.","The domain contains permitted inputs.","Evaluate f(x) by substituting for x."]), topic("Graphs and gradients", "Connect linear equations to straight-line graphs.", ["Gradient is change in y divided by change in x.","The y-intercept is the value at x = 0.","A positive gradient rises from left to right."])] },
];

const quizBanks: Record<string, Array<{ prompt: string; options: string[]; answer: number }>> = {
  Biology: [
    { prompt: "Which cell structure contains most of a eukaryotic cell's genetic material?", options: ["Nucleus", "Cell wall", "Ribosome", "Vacuole"], answer: 0 },
    { prompt: "What happens to an enzyme above its optimum temperature?", options: ["It becomes a carbohydrate", "Its active site can change shape", "It gains a new substrate", "Its reaction must become reversible"], answer: 1 },
    { prompt: "In a cross Aa × Aa, what is the probability of genotype aa?", options: ["0%", "25%", "50%", "75%"], answer: 1 },
    { prompt: "Why is a large surface area useful in an exchange surface?", options: ["It prevents diffusion", "It increases the rate of exchange", "It stops concentration gradients", "It reduces contact with substances"], answer: 1 },
  ],
  Physics: [
    { prompt: "What does acceleration measure?", options: ["Distance per unit time", "Change in velocity per unit time", "Mass per unit volume", "Energy per unit charge"], answer: 1 },
    { prompt: "In a series circuit, which quantity is the same at every point in a single loop?", options: ["Current", "Resistance", "Power", "Potential difference across every component"], answer: 0 },
    { prompt: "At constant wave speed, what happens to wavelength when frequency increases?", options: ["It increases", "It decreases", "It stays fixed", "It becomes zero"], answer: 1 },
    { prompt: "Which statement describes conservation of momentum?", options: ["Total momentum stays constant in an isolated system", "Every object has the same momentum", "Momentum is lost whenever objects collide", "Momentum depends only on energy"], answer: 0 },
  ],
  Mathematics: [
    { prompt: "If 3x + 5 = 20, what is x?", options: ["3", "5", "8", "15"], answer: 1 },
    { prompt: "A line rises 6 units for every 3 units it moves right. What is its gradient?", options: ["1/2", "2", "3", "9"], answer: 1 },
    { prompt: "Which expression is equivalent to (x + 2)(x + 3)?", options: ["x² + 5x + 6", "x² + 6", "2x + 5", "x² + x + 6"], answer: 0 },
    { prompt: "A value increases from 80 to 100. What is the percentage increase?", options: ["20%", "25%", "80%", "125%"], answer: 1 },
  ],
  Chemistry: [
    { prompt: "What is the key feature of a covalent bond?", options: ["A shared pair of electrons", "A shared pair of protons", "A transfer of neutrons", "A force between whole solutions"], answer: 0 },
    { prompt: "Which pH value is acidic at room temperature?", options: ["2", "7", "9", "14"], answer: 0 },
    { prompt: "Why must a chemical equation be balanced?", options: ["To conserve atoms of each element", "To make all coefficients equal", "To show reaction speed", "To remove the need for state symbols"], answer: 0 },
    { prompt: "What does the limiting reactant determine?", options: ["The maximum amount of product", "The color of every product", "The reaction temperature only", "The molar mass of a product"], answer: 0 },
  ],
  English: [
    { prompt: "Which choice is the strongest textual evidence for an interpretation?", options: ["A relevant detail from the passage", "A personal guess", "A fact from an unrelated article", "A broad statement without support"], answer: 0 },
    { prompt: "What is an inference?", options: ["A conclusion supported by clues in the text", "A copied sentence without interpretation", "A heading in a text", "A claim that does not use evidence"], answer: 0 },
    { prompt: "Which sentence has correct subject-verb agreement?", options: ["The group of students are ready.", "The group of students is ready.", "The group of students be ready.", "The group of students were ready today."], answer: 1 },
    { prompt: "What should a transition do in an analytical paragraph?", options: ["Show how ideas relate", "Replace evidence", "Introduce unrelated information", "Repeat the thesis word for word"], answer: 0 },
  ],
};

function json(response: unknown, status = 200) {
  return new Response(JSON.stringify(response), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
function escapePdf(value: string) {
  return value.normalize("NFKD").replace(/[^\x20-\x7E]/g, "").replaceAll("\\", "\\\\").replaceAll("(", "\\(").replaceAll(")", "\\)");
}
function pdfBytes(title: string, subtitle: string, lines: string[]) {
  const allLines = ["ILEARN DEMO STUDY MATERIAL - NOT AN OFFICIAL EXAM DOCUMENT", title, subtitle, "", ...lines];
  let stream = "BT\n/F1 15 Tf\n50 750 Td\n";
  allLines.slice(0, 36).forEach((line, index) => {
    if (index === 0) stream += "/F1 8 Tf\n";
    else if (index === 1) stream += "/F1 18 Tf\n";
    else if (index === 2) stream += "/F1 12 Tf\n";
    else stream += "/F1 10 Tf\n";
    if (index > 0) stream += "0 -22 Td\n";
    stream += "(" + escapePdf(line.slice(0, 105)) + ") Tj\n";
  });
  stream += "ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length " + new TextEncoder().encode(stream).length + " >>\nstream\n" + stream + "\nendstream",
  ];
  let document = "%PDF-1.4\n";
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(new TextEncoder().encode(document).length);
    document += (index + 1) + " 0 obj\n" + object + "\nendobj\n";
  }
  const xrefOffset = new TextEncoder().encode(document).length;
  document += "xref\n0 " + (objects.length + 1) + "\n0000000000 65535 f \n";
  offsets.slice(1).forEach((offset) => { document += String(offset).padStart(10, "0") + " 00000 n \n"; });
  document += "trailer\n<< /Size " + (objects.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xrefOffset + "\n%%EOF";
  return new TextEncoder().encode(document);
}
function chunks<T>(items: T[], size = 100) {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) result.push(items.slice(i, i + size));
  return result;
}
function sessionDate(daysAhead: number, hour: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysAhead);
  date.setUTCHours(hour, 0, 0, 0);
  return date;
}
const fakeStudents = studentNames.map((name, index) => ({
  email: "student" + String(index + 1).padStart(2, "0") + "@demo.ilearn.test",
  name,
  index,
}));
const demoLogins = [...teacherSeeds.map((teacher) => teacher.email), ...fakeStudents.map((student) => student.email)];

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST required." }, 405);
  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return json({ error: "Sign in with the admin account first." }, 401);
    const url = Deno.env.get("SUPABASE_URL") ?? "";
    const publishable = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}").default ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const secrets = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    const serviceKey = secrets.default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!url || !publishable || !serviceKey) return json({ error: "Supabase function keys are unavailable." }, 500);

    const token = authorization.slice("Bearer ".length);
    const authClient = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: { user: caller }, error: authError } = await authClient.auth.getUser(token);
    if (authError || !caller) return json({ error: "Your sign-in has expired. Sign in again." }, 401);
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: callerProfile, error: profileError } = await admin.from("profiles").select("role,account_status").eq("id", caller.id).maybeSingle();
    if (profileError) throw profileError;
    if (callerProfile?.role !== "admin" || callerProfile.account_status !== "active") return json({ error: "Administrator access is required." }, 403);

    const { data: previousRun, error: previousRunError } = await admin.from("demo_seed_runs").select("summary").eq("seed_name", seedName).maybeSingle();
    if (previousRunError) throw previousRunError;
    if (previousRun) return json({ success: true, alreadySeeded: true, summary: previousRun.summary, demoPassword, demoLogins });

    const { data: markers, error: markerError } = await admin.from("demo_seed_records").select("record_key,record_id");
    if (markerError) throw markerError;
    const recordIds = new Map<string, string>((markers ?? []).map((row) => [row.record_key, row.record_id]));
    const newMarkers = new Map<string, string>();
    const idFor = (key: string) => {
      const existing = recordIds.get(key) ?? newMarkers.get(key);
      if (existing) return existing;
      const created = crypto.randomUUID();
      newMarkers.set(key, created);
      return created;
    };
    const saveMarkers = async () => {
      if (!newMarkers.size) return;
      const rows = [...newMarkers.entries()].map(([record_key, record_id]) => ({ record_key, record_id }));
      for (const batch of chunks(rows)) {
        const { error } = await admin.from("demo_seed_records").upsert(batch, { onConflict: "record_key" });
        if (error) throw error;
      }
      for (const [key, value] of newMarkers.entries()) recordIds.set(key, value);
      newMarkers.clear();
    };

    const userMap = new Map<string, AuthUserRecord>();
    for (let page = 1; page <= 20; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      for (const user of data.users) if (user.email) userMap.set(user.email.toLowerCase(), user as AuthUserRecord);
      if (data.users.length < 1000) break;
    }
    async function account(email: string, name: string, persona: "student" | "teacher") {
      let user = userMap.get(email.toLowerCase());
      if (user) {
        const marked = user.app_metadata?.demo_seed === seedName || user.user_metadata?.demo_seed === seedName;
        if (!marked) throw new Error("A reserved demo address already exists: " + email);
      } else {
        const { data, error } = await admin.auth.admin.createUser({
          email,
          password: demoPassword,
          email_confirm: true,
          user_metadata: { full_name: name, signup_persona: persona, demo_seed: seedName },
          app_metadata: { demo_seed: seedName },
        });
        if (error || !data.user) throw error ?? new Error("Could not create demo user " + email);
        user = data.user as AuthUserRecord;
        userMap.set(email.toLowerCase(), user);
      }
      const userKey = "user:" + email.toLowerCase();
      if (!recordIds.has(userKey)) newMarkers.set(userKey, user.id);
      recordIds.set(userKey, user.id);
      return user;
    }

    const mainStudentEmails = ["yasmeennasr@aucegypt.edu", "danialjoseph@aucegypt.edu", "jessynasr@gmail.com", "mohabahmedatteya@gmail.com"];
    const mainTeacherEmail = "omarnasr@gmail.com";
    for (const email of [...mainStudentEmails, mainTeacherEmail, "admin@ilearn.com"]) {
      if (!userMap.has(email)) throw new Error("Expected existing iLearn account was not found: " + email);
    }
    const adminUser = userMap.get("admin@ilearn.com")!;
    const mainTeacher = userMap.get(mainTeacherEmail)!;
    const mainStudentSpecs = [
      { email: "yasmeennasr@aucegypt.edu", curriculum: curricula[0], grade: "Grade 12", subjects: ["Mathematics", "Biology", "Chemistry", "Physics", "English"] },
      { email: "danialjoseph@aucegypt.edu", curriculum: curricula[2], grade: "Grade 12", subjects: ["Mathematics", "Physics", "English"] },
      { email: "jessynasr@gmail.com", curriculum: curricula[0], grade: "Grade 11", subjects: ["Mathematics", "Biology", "Chemistry"] },
      { email: "mohabahmedatteya@gmail.com", curriculum: curricula[7], grade: "Grade 12", subjects: ["English", "Biology"] },
    ];
    const students = [];
    for (const spec of mainStudentSpecs) {
      const user = userMap.get(spec.email)!;
      students.push({ id: user.id, email: spec.email, name: user.user_metadata?.full_name ?? spec.email, curriculum: spec.curriculum, grade: spec.grade, subjects: spec.subjects, index: students.length, existing: true });
    }
    for (const spec of fakeStudents) {
      const user = await account(spec.email, spec.name, "student");
      students.push({ id: user.id, email: spec.email, name: spec.name, curriculum: curricula[spec.index % curricula.length], grade: grades[(spec.index * 3) % grades.length], subjects: ["Mathematics", "Biology", "Physics", "Chemistry", "English"].filter((_, i) => (spec.index + i) % 2 === 0).slice(0, 3), index: students.length, existing: false });
    }

    const teachers = [];
    for (let i = 0; i < teacherSeeds.length; i++) {
      const spec = teacherSeeds[i];
      const user = await account(spec.email, spec.name, "teacher");
      const avatarPath = user.user_metadata?.avatar_path as string | undefined;
      const path = user.id + "/demo-profile.png";
      const imageResponse = await fetch("https://api.dicebear.com/9.x/notionists/png?seed=" + encodeURIComponent(spec.name) + "&size=256");
      if (!imageResponse.ok) throw new Error("Could not generate a demo teacher portrait for " + spec.name);
      const image = new Uint8Array(await imageResponse.arrayBuffer());
      const { error: avatarError } = await admin.storage.from("teacher-avatars").upload(path, image, { contentType: "image/png", upsert: true, cacheControl: "3600" });
      if (avatarError) throw avatarError;
      if (avatarPath !== path) {
        const { error } = await admin.auth.admin.updateUserById(user.id, { user_metadata: { ...user.user_metadata, avatar_path: path } });
        if (error) throw error;
      }
      teachers.push({ id: user.id, email: spec.email, name: spec.name, bio: spec.bio, verification_status: spec.verification_status, index: i, avatarPath: path });
    }
    const adminTeacherProfile = {
      id: mainTeacher.id,
      email: mainTeacherEmail,
      name: mainTeacher.user_metadata?.full_name ?? "Omar Nasr",
      bio: "Secondary biology teacher helping students connect cellular processes, genetics, and human physiology through clear explanations and exam practice.",
      verification_status: "verified",
      index: -1,
      avatarPath: mainTeacher.user_metadata?.avatar_path as string | undefined,
    };
    const { data: missingMainProfile, error: missingMainError } = await admin.from("teacher_profiles").select("user_id").eq("user_id", mainTeacher.id).maybeSingle();
    if (missingMainError) throw missingMainError;
    teachers.unshift(adminTeacherProfile);

    const studentIds = students.map((student) => student.id);
    const { data: currentStudentProfiles, error: studentProfilesError } = await admin.from("student_profiles").select("user_id,curriculum,grade,subjects").in("user_id", studentIds);
    if (studentProfilesError) throw studentProfilesError;
    const preferenceById = new Map((currentStudentProfiles ?? []).map((row) => [row.user_id, row]));
    for (const student of students) {
      const existing = preferenceById.get(student.id);
      if (existing?.curriculum) student.curriculum = existing.curriculum;
      if (existing?.grade) student.grade = existing.grade;
      if (existing?.subjects?.length) student.subjects = existing.subjects;
    }
    const studentProfileRows = students.map((student) => {
      const existing = preferenceById.get(student.id);
      return {
        user_id: student.id,
        curriculum: existing?.curriculum || student.curriculum,
        grade: existing?.grade || student.grade,
        subjects: existing?.subjects?.length ? existing.subjects : student.subjects,
      };
    });

    const coursesWithIds = courses.map((course, index) => ({ ...course, id: idFor("course:" + index) }));
    const availableCourses = coursesWithIds.map((course, index) => ({
      ...course,
      index,
      teacher_id: course.teacher === -1 ? mainTeacher.id : teachers[course.teacher + 1].id,
      delivery_type: course.delivery ?? "recorded",
      course_price: 850 + (index % 7) * 150,
      starts_at: new Date(Date.now() - 21 * 86400000).toISOString(),
      ends_at: new Date(Date.now() + 180 * 86400000).toISOString(),
    }));
    const liveOnly = availableCourses.filter((course) => course.delivery_type === "live_only");
    const lectures = [];
    const assets = [];
    const quizzes = [];
    const questions = [];
    const answerKeys = [];
    const sessions = [];
    const sessionLinks = [];
    const pdfTasks: Array<{ path: string; bytes: Uint8Array }> = [];
    const teacherCredentialRows = [];
    const profileNotifications = [];
    const lessonByCourse = new Map<string, string[]>();
    const quizByCourse = new Map<string, string>();
    const sessionByCourse = new Map<string, string[]>();

    for (const [teacherIndex, teacher] of teachers.entries()) {
      const spec = teacherIndex === 0 ? null : teacherSeeds[teacherIndex - 1];
      if (spec?.verification_status === "under_review") {
        const credentialPath = teacher.id + "/demo-degree.pdf";
        const credential = pdfBytes("Sample Teaching Qualification", teacher.name, [
          "DEMO SAMPLE - NOT AN OFFICIAL CREDENTIAL",
          "Teaching subject: " + spec.name,
          "Issuing institution: iLearn fictional demo institute",
          "Reference: DEMO-" + String(teacherIndex).padStart(3, "0"),
          "This file exists only to demonstrate administrator review.",
        ]);
        pdfTasks.push({ path: "teacher-credentials:" + credentialPath, bytes: credential });
        teacherCredentialRows.push({
          user_id: teacher.id,
          verification_status: "under_review",
          bio: spec.bio,
          credentials: [{ kind: "degree", label: "Demo teaching qualification (sample)", file_name: "demo-degree.pdf", object_path: credentialPath, content_type: "application/pdf" }],
          reviewed_by: null,
          reviewed_at: null,
        });
      } else {
        teacherCredentialRows.push({ user_id: teacher.id, verification_status: "verified", bio: teacher.bio, credentials: [], reviewed_at: new Date().toISOString() });
      }
    }

    const sessionCourseIndexes = new Set<number>();
    for (let i = 0; i < availableCourses.length; i++) {
      const course = availableCourses[i];
      if (course.delivery_type === "live_only" || course.delivery_type === "hybrid") sessionCourseIndexes.add(i);
    }
    for (const course of availableCourses) {
      if (course.delivery_type !== "live_only") {
        const lectureIds = [];
        for (let lessonIndex = 0; lessonIndex < course.topics.length; lessonIndex++) {
          const lesson = course.topics[lessonIndex];
          const lectureId = idFor("lecture:" + course.index + ":" + lessonIndex);
          lectureIds.push(lectureId);
          const daysOld = 2 + lessonIndex * 3;
          lectures.push({
            id: lectureId, course_id: course.id, title: lesson.title, description: lesson.summary,
            sequence_number: lessonIndex + 1, published_at: new Date(Date.now() - daysOld * 86400000).toISOString(),
            completion_window_hours: 168, status: "published", price: 0,
          });
          const path = "demo-seed/" + course.id + "/" + lectureId + "-revision-notes.pdf";
          const lines = [
            "Course: " + course.title,
            "Curriculum: " + course.curriculum + " | " + course.grade,
            "Lesson focus: " + lesson.summary,
            "Key ideas:",
            ...lesson.points.map((point) => "- " + point),
            "",
            "Quick self-check: explain one key idea in your own words, then compare it with the lesson summary.",
            "This generated document is fictional study material for an iLearn product demo.",
          ];
          pdfTasks.push({ path: "course-content:" + path, bytes: pdfBytes(lesson.title + " - Revision Notes", course.title, lines) });
          assets.push({ lecture_id: lectureId, video_url: null, materials: [{ title: lesson.title + " - Revision Notes.pdf", url: "storage://course-content/" + path }] });
        }
        lessonByCourse.set(course.id, lectureIds);
      }

      const quizId = idFor("quiz:" + course.index);
      quizByCourse.set(course.id, quizId);
      quizzes.push({
        id: quizId, course_id: course.id, lecture_id: null,
        title: course.title + " - Prerequisite Check", is_prerequisite: true,
        passing_score: 70, retakes_allowed: 2, published: true,
      });
      const bank = quizBanks[course.subject];
      for (let questionIndex = 0; questionIndex < bank.length; questionIndex++) {
        const item = bank[questionIndex];
        const questionId = idFor("question:" + course.index + ":" + questionIndex);
        questions.push({
          id: questionId, quiz_id: quizId, prompt: item.prompt,
          options: item.options, points: 1, sequence_number: questionIndex + 1,
        });
        answerKeys.push({ question_id: questionId, correct_option: item.answer });
      }

      if (sessionCourseIndexes.has(course.index)) {
        const sessionIds = [];
        const count = course.delivery_type === "live_only" ? 3 : 2;
        for (let sessionIndex = 0; sessionIndex < count; sessionIndex++) {
          const sessionId = idFor("session:" + course.index + ":" + sessionIndex);
          const starts = sessionDate(2 + course.index % 5 + sessionIndex * 4, 14 + (sessionIndex % 3));
          sessionIds.push(sessionId);
          sessions.push({
            id: sessionId, course_id: course.id,
            title: lessonTitleFor(course, sessionIndex),
            description: "Fictional demo session with guided examples, student questions, and a short recap.",
            starts_at: starts.toISOString(),
            ends_at: new Date(starts.getTime() + 75 * 60000).toISOString(),
            session_price: 200 + sessionIndex * 50, status: "scheduled",
          });
          sessionLinks.push({ session_id: sessionId, meeting_url: "https://meet.example.test/ilearn-demo/" + sessionId });
        }
        sessionByCourse.set(course.id, sessionIds);
      }
    }

    const courseInsertRows = availableCourses.map((course) => {
      const flagged = [1, 8, 14].includes(course.index);
      return {
        id: course.id, teacher_id: course.teacher_id, title: course.title,
        description: course.description, subject: course.subject,
        curriculum: course.curriculum, grade: course.grade,
        delivery_type: course.delivery_type, status: "draft",
        course_price: course.course_price, starts_at: course.starts_at, ends_at: course.ends_at,
        moderation_status: flagged ? "flagged" : "clear",
        moderation_reason: flagged ? "Demo sample: verify that the course outline matches the selected curriculum." : null,
        moderated_at: flagged ? new Date().toISOString() : null,
        moderated_by: flagged ? adminUser.id : null,
      };
    });

    const purchaseRows = [];
    const entitlementRows = [];
    const progressRows = [];
    const attemptRows = [];
    const reviewRows = [];
    const supportRows = [];
    const purchaseByStudentCourse = new Map<string, string>();
    const purchasedByCourse = new Map<string, string[]>();
    const courseForStudent = new Map<string, string[]>();

    function buyCourse(student: typeof students[number], course: typeof availableCourses[number], purchaseType: "course" | "live_session", liveSessionId?: string) {
      const isSession = purchaseType === "live_session";
      const purchaseId = idFor("purchase:" + student.id + ":" + course.id + ":" + (isSession ? liveSessionId : "course"));
      const dayOffset = (student.index * 3 + course.index) % 27;
      const createdAt = new Date(Date.now() - dayOffset * 86400000).toISOString();
      purchaseRows.push({
        id: purchaseId, student_id: student.id,
        course_id: isSession ? null : course.id,
        lecture_id: null, live_session_id: isSession ? liveSessionId : null,
        purchase_type: purchaseType, amount: isSession ? 200 : course.course_price,
        currency: "EGP", payment_status: "paid", provider: "simulated",
        provider_reference: "DEMO-" + purchaseId.slice(0, 8).toUpperCase(),
        created_at: createdAt, paid_at: createdAt,
      });
      entitlementRows.push({
        id: idFor("entitlement:" + purchaseId), purchase_id: purchaseId,
        student_id: student.id, course_id: isSession ? null : course.id,
        lecture_id: null, live_session_id: isSession ? liveSessionId : null,
        granted_at: createdAt, revoked_at: null,
      });
      if (!isSession) {
        purchaseByStudentCourse.set(student.id + ":" + course.id, purchaseId);
        purchasedByCourse.set(course.id, [...(purchasedByCourse.get(course.id) ?? []), student.id]);
        courseForStudent.set(student.id, [...(courseForStudent.get(student.id) ?? []), course.id]);
      }
      return purchaseId;
    }

    for (const student of students) {
      const candidates = availableCourses.filter((course) => course.curriculum === student.curriculum && course.grade === student.grade);
      if (!candidates.length) continue;
      const selected = [];
      const first = candidates[student.index % candidates.length];
      selected.push(first);
      if (candidates.length > 1) {
        const second = candidates[(student.index % candidates.length + 1) % candidates.length];
        if (!selected.some((course) => course.id === second.id)) selected.push(second);
      }
      for (const course of selected) {
        if (course.delivery_type === "live_only") {
          const courseSessions = sessionByCourse.get(course.id) ?? [];
          if (courseSessions.length && student.index % 2 === 0) {
            buyCourse(student, course, "course");
          } else if (courseSessions.length) {
            buyCourse(student, course, "live_session", courseSessions[student.index % courseSessions.length]);
          } else {
            buyCourse(student, course, "course");
          }
        } else {
          buyCourse(student, course, "course");
        }
      }
    }

    const yasmeen = students.find((student) => student.email === "yasmeennasr@aucegypt.edu")!;
    const yasmeenCourses = [0, 13, 22].map((index) => availableCourses[index])
      .filter((course) => course && course.curriculum === yasmeen.curriculum && course.grade === yasmeen.grade);
    for (const course of yasmeenCourses) {
      if (!purchaseByStudentCourse.has(yasmeen.id + ":" + course.id)) buyCourse(yasmeen, course, "course");
    }

    for (const [courseIndex, course] of availableCourses.entries()) {
      let enrolledIds = purchasedByCourse.get(course.id) ?? [];
      if (enrolledIds.length < 2) {
        const group = students.filter((student) => student.curriculum === course.curriculum && student.grade === course.grade);
        if (!group.length) continue;
        const picks = [group[courseIndex % group.length], group[(courseIndex + 1) % group.length]];
        for (const student of picks) {
          if (!purchaseByStudentCourse.has(student.id + ":" + course.id)) {
            if (course.delivery_type === "live_only") {
              buyCourse(student, course, "course");
            } else {
              buyCourse(student, course, "course");
            }
          }
        }
        enrolledIds = purchasedByCourse.get(course.id) ?? [];
      }
      const chosenStudents = [...new Set(enrolledIds)].slice(0, 3);
      for (let reviewIndex = 0; reviewIndex < chosenStudents.length; reviewIndex++) {
        const studentId = chosenStudents[reviewIndex];
        const reviewId = idFor("review:" + course.id + ":" + studentId);
        const isPending = reviewIndex === 2 && courseIndex % 4 === 0;
        const rating = reviewIndex === 0 ? 5 : reviewIndex === 1 ? 4 : 5;
        const comments = [
          "The worked examples made the main ideas easier to follow, and the revision notes were useful before practice.",
          "Clear explanations and a good pace. I especially liked the step-by-step exam guidance.",
          "Helpful course structure with useful practice questions and a concise recap.",
        ];
        reviewRows.push({
          id: reviewId, course_id: course.id, student_id: studentId, rating,
          body: comments[(courseIndex + reviewIndex) % comments.length],
          moderation_status: isPending ? "pending" : "approved",
          created_at: new Date(Date.now() - (courseIndex + reviewIndex + 1) * 86400000).toISOString(),
        });
      }

      for (const studentId of chosenStudents) {
        const lectureIds = lessonByCourse.get(course.id) ?? [];
        for (let lessonIndex = 0; lessonIndex < lectureIds.length; lessonIndex++) {
          const completion = (courseIndex + students.find((student) => student.id === studentId)!.index + lessonIndex) % 4;
          const duration = 600 + lessonIndex * 90;
          const watched = completion === 0 ? duration : completion === 1 ? Math.floor(duration * 0.82) : completion === 2 ? Math.floor(duration * 0.42) : 0;
          progressRows.push({
            student_id: studentId, lecture_id: lectureIds[lessonIndex],
            watched_seconds: watched, video_duration_seconds: duration,
            completed_at: watched >= duration * 0.75 ? new Date(Date.now() - (lessonIndex + 1) * 3600000).toISOString() : null,
          });
        }
        const quizId = quizByCourse.get(course.id)!;
        const attemptId = idFor("attempt:" + studentId + ":" + quizId);
        const passed = (courseIndex + students.find((student) => student.id === studentId)!.index) % 5 !== 0;
        attemptRows.push({
          id: attemptId, quiz_id: quizId, student_id: studentId,
          score: passed ? 75 + ((courseIndex + 13) % 4) * 5 : 55,
          passed, answers: {}, attempted_at: new Date(Date.now() - (courseIndex + 2) * 86400000).toISOString(),
        });
      }
    }

    const flaggedCourseNotifications = availableCourses.filter((course) => [1, 8, 14].includes(course.index)).map((course) => ({
      id: idFor("notification:flagged-course:" + course.id),
      user_id: course.teacher_id, title: "Course flagged for review",
      body: "“" + course.title + "” was flagged by the iLearn admin team. Reason: Demo sample: verify that the course outline matches the selected curriculum.",
      href: "/teacher/courses/" + course.id,
      created_at: new Date().toISOString(),
    }));

    const supportSubjects = ["Question about a lesson", "Help with a revision resource", "Course access question", "Quiz retake clarification", "Upcoming live session"];
    for (let i = 0; i < 12; i++) {
      const student = students[(i * 3 + 2) % students.length];
      const courseId = courseForStudent.get(student.id)?.[0];
      const course = availableCourses.find((item) => item.id === courseId);
      if (!course) continue;
      supportRows.push({
        id: idFor("support:" + i), student_id: student.id, course_id: course.id,
        teacher_id: course.teacher_id, subject: supportSubjects[i % supportSubjects.length],
        message: "Demo support request: could you clarify the key steps in " + course.title + "?",
        status: ["open", "in_progress", "resolved", "open"][i % 4],
        created_at: new Date(Date.now() - (i + 1) * 86400000).toISOString(),
        updated_at: new Date(Date.now() - i * 3600000).toISOString(),
      });
    }

    const specialRefundRows = [];
    const refundSource = purchaseRows.filter((row) => row.purchase_type === "course").slice(5, 8);
    for (const original of refundSource) {
      const refundId = idFor("refund:" + original.id);
      const refunded = { ...original, id: refundId, payment_status: "refunded", provider_reference: "DEMO-REFUND-" + refundId.slice(0, 8).toUpperCase() };
      specialRefundRows.push(refunded);
      const originalEntitlement = entitlementRows.find((row) => row.purchase_id === original.id);
      if (originalEntitlement) originalEntitlement.revoked_at = new Date().toISOString();
      entitlementRows.push({ ...originalEntitlement, id: idFor("entitlement:" + refundId), purchase_id: refundId, granted_at: original.paid_at, revoked_at: new Date().toISOString() });
    }
    purchaseRows.push(...specialRefundRows);

    const omarPayoutId = idFor("payout:omar");
    const payoutRows = [{
      id: omarPayoutId, teacher_id: mainTeacher.id, amount: 1200,
      status: "pending", requested_at: new Date(Date.now() - 2 * 86400000).toISOString(),
      note: "Demo payout request; no money was transferred.", provider: "simulated",
    }];

    await saveMarkers();

    for (const batch of chunks(pdfTasks, 8)) {
      await Promise.all(batch.map(async (task) => {
        const separator = task.path.indexOf(":");
        const bucket = task.path.slice(0, separator);
        const path = task.path.slice(separator + 1);
        const { error } = await admin.storage.from(bucket).upload(path, task.bytes, { contentType: "application/pdf", upsert: true, cacheControl: "3600" });
        if (error) throw error;
      }));
    }

    const write = async (table: string, rows: unknown[], onConflict = "id") => {
      if (!rows.length) return;
      for (const batch of chunks(rows, 100)) {
        const { error } = await admin.from(table).upsert(batch, { onConflict });
        if (error) throw new Error(table + ": " + error.message);
      }
    };
    await write("student_profiles", studentProfileRows, "user_id");
    await write("teacher_profiles", teacherCredentialRows, "user_id");
    await write("courses", courseInsertRows);
    await write("lectures", lectures);
    await write("lecture_assets", assets, "lecture_id");
    await write("live_sessions", sessions);
    await write("live_session_links", sessionLinks, "session_id");
    await write("quizzes", quizzes);
    await write("quiz_questions", questions);
    await write("quiz_answer_keys", answerKeys, "question_id");
    await write("purchases", purchaseRows);
    await write("entitlements", entitlementRows, "purchase_id");
    await write("learning_progress", progressRows, "student_id,lecture_id");
    await write("quiz_attempts", attemptRows);
    await write("reviews", reviewRows);
    await write("support_requests", supportRows);
    await write("teacher_payout_requests", payoutRows);
    await write("notifications", flaggedCourseNotifications);

    for (const flagged of courseInsertRows.filter((course) => course.moderation_status === "flagged")) {
      const { error } = await admin.from("courses").update({ status: "published" }).eq("id", flagged.id);
      if (error) throw error;
    }
    for (const course of courseInsertRows.filter((course) => course.moderation_status === "clear")) {
      const { error } = await admin.from("courses").update({ status: "published" }).eq("id", course.id);
      if (error) throw error;
    }

    const summary = {
      admins: 1, teachers: teachers.length, verifiedTeachers: teachers.filter((teacher) => teacher.verification_status === "verified").length,
      pendingTeacherReviews: teachers.filter((teacher) => teacher.verification_status === "under_review").length,
      students: students.length, courses: availableCourses.length,
      flaggedCourses: 3, lessons: lectures.length, quizzes: quizzes.length,
      quizQuestions: questions.length, liveSessions: sessions.length,
      paidAndRefundedPurchases: purchaseRows.length, activeEnrollments: entitlementRows.filter((row) => !row.revoked_at).length,
      reviews: reviewRows.length, supportRequests: supportRows.length,
      teachersWithSimulatedSales: [...new Set(availableCourses.map((course) => course.teacher_id))].length,
    };
    const { error: runInsertError } = await admin.from("demo_seed_runs").upsert({
      seed_name: seedName, seeded_by: caller.id, summary, seeded_at: new Date().toISOString(),
    }, { onConflict: "seed_name" });
    if (runInsertError) throw runInsertError;

    return json({
      success: true, alreadySeeded: false, summary, demoPassword,
      demoLogins,
    });
  } catch (error) {
    console.error("Demo seed failed", error);
    return json({ error: error instanceof Error ? error.message : "Demo seed failed." }, 500);
  }
});

function lessonTitleFor(course: CourseSeed, index: number) {
  return ["Core concepts workshop", "Guided exam practice", "Review and questions"][index] + ": " + course.title;
}
