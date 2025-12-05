import Matter from 'matter-js';
import { NeuralNetwork } from './NeuralNetwork';
import { SimulationConfig, GenerationStats } from '../types';

const CATEGORY_GROUND = 0x0001;
const CATEGORY_CREATURE = 0x0002;

export class Creature {
  id: string;
  brain: NeuralNetwork;
  composite: Matter.Composite;
  fitness: number = 0;
  dead: boolean = false;
  finished: boolean = false;
  
  // Track inputs for visualization
  inputs: number[];
  
  // Stats
  muscleUsageAccumulator: number = 0;
  lifespanFrames: number = 0;
  maxDistance: number = -Infinity;
  
  // Bodies
  torso: Matter.Body;
  leftLeg: Matter.Body;
  rightLeg: Matter.Body;
  leftShin: Matter.Body;
  rightShin: Matter.Body;
  // Arms
  leftArm: Matter.Body;
  rightArm: Matter.Body;
  leftForearm: Matter.Body;
  rightForearm: Matter.Body;
  
  // Joints & Muscles (Legs)
  leftHipJoint: Matter.Constraint;
  rightHipJoint: Matter.Constraint;
  leftKneeJoint: Matter.Constraint;
  rightKneeJoint: Matter.Constraint;
  leftHipMuscle: Matter.Constraint;
  rightHipMuscle: Matter.Constraint;
  leftKneeMuscle: Matter.Constraint;
  rightKneeMuscle: Matter.Constraint;
  
  // Joints & Muscles (Arms)
  leftShoulderJoint: Matter.Constraint;
  rightShoulderJoint: Matter.Constraint;
  leftElbowJoint: Matter.Constraint;
  rightElbowJoint: Matter.Constraint;
  leftShoulderMuscle: Matter.Constraint;
  rightShoulderMuscle: Matter.Constraint;
  leftElbowMuscle: Matter.Constraint;
  rightElbowMuscle: Matter.Constraint;

  constructor(x: number, y: number, frictionAir: number, brain?: NeuralNetwork) {
    this.id = Math.random().toString(36).substr(2, 4).toUpperCase();
    
    // Inputs: 
    // 0-12: Standard body/velocity
    // 13-14: Target Dist
    // 15-18: Arm angles
    // 19-20: Ground Contact Sensors (L, R) - CRITICAL for walking logic
    const inputCount = 21; 
    const hiddenCount = 45; 
    // Outputs:
    // 0-3: Leg Lengths
    // 4-7: Leg Stiffness
    // 8-11: Arm Lengths
    // 12-15: Arm Stiffness
    const outputCount = 16; 
    
    if (brain && (brain.inputNodes !== inputCount || brain.outputNodes !== outputCount)) {
        console.warn("Brain architecture mismatch, creating new random brain");
        this.brain = new NeuralNetwork(inputCount, hiddenCount, outputCount);
    } else {
        this.brain = brain || new NeuralNetwork(inputCount, hiddenCount, outputCount); 
    }
    
    this.inputs = new Array(inputCount).fill(0);
    
    const group = Matter.Body.nextGroup(true);
    
    // Dimensions
    const torsoW = 40, torsoH = 80;
    const legW = 15, legH = 40;
    const shinW = 12, shinH = 40;
    const armW = 12, armH = 35;
    const forearmW = 10, forearmH = 35;

    const commonBodyOpts = {
      collisionFilter: { group: group, category: CATEGORY_CREATURE, mask: CATEGORY_GROUND },
      frictionAir: frictionAir,
      density: 0.1
    };
    
    // HEAVY FEET physics for pendulum stability
    // Increasing density of shins significantly lowers the center of gravity.
    const footBodyOpts = {
      ...commonBodyOpts,
      density: 2.0, 
      friction: 1.0, // High friction to prevent slipping
      frictionStatic: 1.0
    };

    // --- Create Bodies ---
    this.torso = Matter.Bodies.rectangle(x, y, torsoW, torsoH, { ...commonBodyOpts, label: 'torso' });
    
    // Legs
    this.leftLeg = Matter.Bodies.rectangle(x, y + torsoH/2 + legH/2, legW, legH, { ...commonBodyOpts, label: 'leftLeg' });
    this.leftShin = Matter.Bodies.rectangle(x, y + torsoH/2 + legH + shinH/2, shinW, shinH, { ...footBodyOpts, label: 'leftShin' });
    this.rightLeg = Matter.Bodies.rectangle(x, y + torsoH/2 + legH/2, legW, legH, { ...commonBodyOpts, label: 'rightLeg' });
    this.rightShin = Matter.Bodies.rectangle(x, y + torsoH/2 + legH + shinH/2, shinW, shinH, { ...footBodyOpts, label: 'rightShin' });

    // Arms (Positioned near top of torso)
    const shoulderY = y - torsoH/3;
    this.leftArm = Matter.Bodies.rectangle(x, shoulderY + armH/2, armW, armH, { ...commonBodyOpts, label: 'leftArm' });
    this.rightArm = Matter.Bodies.rectangle(x, shoulderY + armH/2, armW, armH, { ...commonBodyOpts, label: 'rightArm' });
    this.leftForearm = Matter.Bodies.rectangle(x, shoulderY + armH + forearmH/2, forearmW, forearmH, { ...commonBodyOpts, label: 'leftForearm' });
    this.rightForearm = Matter.Bodies.rectangle(x, shoulderY + armH + forearmH/2, forearmW, forearmH, { ...commonBodyOpts, label: 'rightForearm' });

    // --- Joints ---
    const pivotOpts = { stiffness: 0.9, length: 0, render: { visible: false } };

    // Hips
    this.leftHipJoint = Matter.Constraint.create({
      bodyA: this.torso, bodyB: this.leftLeg,
      pointA: { x: -10, y: torsoH/2 }, pointB: { x: 0, y: -legH/2 },
      ...pivotOpts
    });
    this.rightHipJoint = Matter.Constraint.create({
      bodyA: this.torso, bodyB: this.rightLeg,
      pointA: { x: 10, y: torsoH/2 }, pointB: { x: 0, y: -legH/2 },
      ...pivotOpts
    });

    // Knees
    this.leftKneeJoint = Matter.Constraint.create({
      bodyA: this.leftLeg, bodyB: this.leftShin,
      pointA: { x: 0, y: legH/2 }, pointB: { x: 0, y: -shinH/2 },
      ...pivotOpts
    });
    this.rightKneeJoint = Matter.Constraint.create({
      bodyA: this.rightLeg, bodyB: this.rightShin,
      pointA: { x: 0, y: legH/2 }, pointB: { x: 0, y: -shinH/2 },
      ...pivotOpts
    });

    // Shoulders (Top of torso)
    this.leftShoulderJoint = Matter.Constraint.create({
      bodyA: this.torso, bodyB: this.leftArm,
      pointA: { x: -15, y: -torsoH/3 }, pointB: { x: 0, y: -armH/2 },
      ...pivotOpts
    });
    this.rightShoulderJoint = Matter.Constraint.create({
      bodyA: this.torso, bodyB: this.rightArm,
      pointA: { x: 15, y: -torsoH/3 }, pointB: { x: 0, y: -armH/2 },
      ...pivotOpts
    });

    // Elbows
    this.leftElbowJoint = Matter.Constraint.create({
      bodyA: this.leftArm, bodyB: this.leftForearm,
      pointA: { x: 0, y: armH/2 }, pointB: { x: 0, y: -forearmH/2 },
      ...pivotOpts
    });
    this.rightElbowJoint = Matter.Constraint.create({
      bodyA: this.rightArm, bodyB: this.rightForearm,
      pointA: { x: 0, y: armH/2 }, pointB: { x: 0, y: -forearmH/2 },
      ...pivotOpts
    });

    // --- Muscles ---
    const muscleOpts = { stiffness: 0.15, damping: 0.05, render: { visible: false } };

    // Leg Muscles
    this.leftHipMuscle = Matter.Constraint.create({
      bodyA: this.torso, bodyB: this.leftLeg,
      pointA: { x: -20, y: torsoH/4 }, pointB: { x: 0, y: legH/4 }, length: 40, ...muscleOpts
    });
    this.rightHipMuscle = Matter.Constraint.create({
      bodyA: this.torso, bodyB: this.rightLeg,
      pointA: { x: 20, y: torsoH/4 }, pointB: { x: 0, y: legH/4 }, length: 40, ...muscleOpts
    });
    this.leftKneeMuscle = Matter.Constraint.create({
      bodyA: this.leftLeg, bodyB: this.leftShin,
      pointA: { x: -10, y: 0 }, pointB: { x: 0, y: shinH/2 }, length: 30, ...muscleOpts
    });
    this.rightKneeMuscle = Matter.Constraint.create({
      bodyA: this.rightLeg, bodyB: this.rightShin,
      pointA: { x: 10, y: 0 }, pointB: { x: 0, y: shinH/2 }, length: 30, ...muscleOpts
    });

    // Arm Muscles (Allow swinging)
    this.leftShoulderMuscle = Matter.Constraint.create({
      bodyA: this.torso, bodyB: this.leftArm,
      pointA: { x: -20, y: 0 }, pointB: { x: 0, y: armH/4 }, length: 35, ...muscleOpts
    });
    this.rightShoulderMuscle = Matter.Constraint.create({
      bodyA: this.torso, bodyB: this.rightArm,
      pointA: { x: 20, y: 0 }, pointB: { x: 0, y: armH/4 }, length: 35, ...muscleOpts
    });
    this.leftElbowMuscle = Matter.Constraint.create({
      bodyA: this.leftArm, bodyB: this.leftForearm,
      pointA: { x: -8, y: 0 }, pointB: { x: 0, y: forearmH/2 }, length: 25, ...muscleOpts
    });
    this.rightElbowMuscle = Matter.Constraint.create({
      bodyA: this.rightArm, bodyB: this.rightForearm,
      pointA: { x: 8, y: 0 }, pointB: { x: 0, y: forearmH/2 }, length: 25, ...muscleOpts
    });


    this.composite = Matter.Composite.create({
      bodies: [
        this.torso, 
        this.leftLeg, this.leftShin, this.rightLeg, this.rightShin,
        this.leftArm, this.leftForearm, this.rightArm, this.rightForearm
      ],
      constraints: [
        this.leftHipJoint, this.rightHipJoint, this.leftKneeJoint, this.rightKneeJoint,
        this.leftHipMuscle, this.rightHipMuscle, this.leftKneeMuscle, this.rightKneeMuscle,
        this.leftShoulderJoint, this.rightShoulderJoint, this.leftElbowJoint, this.rightElbowJoint,
        this.leftShoulderMuscle, this.rightShoulderMuscle, this.leftElbowMuscle, this.rightElbowMuscle
      ]
    });
  }

  setFrictionAir(val: number) {
    [
        this.torso, 
        this.leftLeg, this.rightLeg, this.leftShin, this.rightShin,
        this.leftArm, this.rightArm, this.leftForearm, this.rightForearm
    ].forEach(b => {
        Matter.Body.set(b, 'frictionAir', val);
    });
  }

  think(config: SimulationConfig, targetPos: {x: number, y: number}, groundLevel: number) {
    if (this.dead || this.finished) return;

    // Standard Sensors (0-12)
    this.inputs[0] = this.torso.angle / Math.PI;
    this.inputs[1] = this.torso.angularVelocity;
    this.inputs[2] = (this.leftLeg.angle - this.torso.angle) / Math.PI;
    this.inputs[3] = (this.rightLeg.angle - this.torso.angle) / Math.PI;
    this.inputs[4] = (this.leftShin.angle - this.leftLeg.angle) / Math.PI;
    this.inputs[5] = (this.rightShin.angle - this.rightLeg.angle) / Math.PI;
    this.inputs[6] = Math.min(this.torso.position.y / 1000, 1);
    const timeScale = 0.2;
    this.inputs[7] = Math.sin(this.lifespanFrames * timeScale);
    this.inputs[8] = Math.cos(this.lifespanFrames * timeScale);
    this.inputs[9] = this.torso.velocity.x / 10;
    this.inputs[10] = this.torso.velocity.y / 10;
    this.inputs[11] = this.leftShin.angularVelocity;
    this.inputs[12] = this.rightShin.angularVelocity;
    
    // Target Sensors (13-14)
    const deltaX = targetPos.x - this.torso.position.x;
    const deltaY = targetPos.y - this.torso.position.y;
    this.inputs[13] = Math.tanh(deltaX / 2500); 
    this.inputs[14] = Math.tanh(deltaY / 1000);

    // Arm Sensors (15-18)
    this.inputs[15] = (this.leftArm.angle - this.torso.angle) / Math.PI;
    this.inputs[16] = (this.rightArm.angle - this.torso.angle) / Math.PI;
    this.inputs[17] = (this.leftForearm.angle - this.leftArm.angle) / Math.PI;
    this.inputs[18] = (this.rightForearm.angle - this.rightArm.angle) / Math.PI;

    // Ground Sensors (19-20) 
    // Check if the bottom of the shin is close to the ground (approx groundLevel)
    // The shin height is 40. Center to bottom is roughly 20.
    const threshold = 5; 
    const lDist = groundLevel - (this.leftShin.position.y + 20); // dist to ground
    const rDist = groundLevel - (this.rightShin.position.y + 20);
    
    this.inputs[19] = lDist < threshold && lDist > -threshold ? 1.0 : -1.0;
    this.inputs[20] = rDist < threshold && rDist > -threshold ? 1.0 : -1.0;

    const outputs = this.brain.predict(this.inputs);
    
    const map = (val: number, min: number, max: number) => ((val + 1) / 2) * (max - min) + min;

    // Muscle Lengths (Legs 0-3)
    this.leftHipMuscle.length = map(outputs[0], 30, 70);
    this.rightHipMuscle.length = map(outputs[2], 30, 70);
    this.leftKneeMuscle.length = map(outputs[1], 20, 50);
    this.rightKneeMuscle.length = map(outputs[3], 20, 50);

    // Muscle Stiffness (Legs 4-7)
    const strength = config.muscleStrength || 1.0;
    const minStiff = 0.02 * strength;
    const maxStiff = 0.6 * strength;
    
    this.leftHipMuscle.stiffness = map(outputs[4], minStiff, maxStiff);
    this.leftKneeMuscle.stiffness = map(outputs[5], minStiff, maxStiff);
    this.rightHipMuscle.stiffness = map(outputs[6], minStiff, maxStiff);
    this.rightKneeMuscle.stiffness = map(outputs[7], minStiff, maxStiff);

    // Arm Control (Lengths 8-11, Stiffness 12-15)
    this.leftShoulderMuscle.length = map(outputs[8], 25, 55);
    this.rightShoulderMuscle.length = map(outputs[9], 25, 55);
    this.leftElbowMuscle.length = map(outputs[10], 20, 45);
    this.rightElbowMuscle.length = map(outputs[11], 20, 45);

    this.leftShoulderMuscle.stiffness = map(outputs[12], minStiff, maxStiff);
    this.rightShoulderMuscle.stiffness = map(outputs[13], minStiff, maxStiff);
    this.leftElbowMuscle.stiffness = map(outputs[14], minStiff, maxStiff);
    this.rightElbowMuscle.stiffness = map(outputs[15], minStiff, maxStiff);

    const avgStiff = (this.leftHipMuscle.stiffness + this.rightHipMuscle.stiffness) / 2;
    this.muscleUsageAccumulator += (
        Math.abs(outputs[0]) + Math.abs(outputs[1]) + 
        Math.abs(outputs[2]) + Math.abs(outputs[3]) +
        Math.abs(outputs[8]) + Math.abs(outputs[9])
    ) * avgStiff;
  }

  update(targetPos: {x: number, y: number}) {
    if (this.dead || this.finished) return;
    
    this.lifespanFrames++;
    
    // --- FITNESS LOGIC FOR WALKING ---
    const dist = this.torso.position.x; 
    let score = dist;

    // Upright Posture Bonus
    // We want to reward them heavily for keeping their head up
    const angle = Math.abs(this.torso.angle);
    if (angle < 0.2) {
        score += 5; 
    } else if (angle < 0.5) {
        score += 1;
    } else {
        score -= 2; 
    }

    // Height Bonus (Don't crawl)
    // Ground is approx height - 20. Torso height 80.
    // Optimal Y is roughly ground - 60 - 40 - 40 = ground - 140
    // If torso is too low (crawling), penalize.
    if (this.torso.position.y > (window.innerHeight - 100)) {
       score -= 1; // Crawling penalty
    }

    if (this.torso.position.x >= targetPos.x) {
        score += 10000;
        this.finished = true;
        this.dead = true; 
    }

    // Accumulate fitness
    this.fitness += score * 0.01; 
    
    if (dist > this.maxDistance) this.maxDistance = dist;

    // Death conditions
    if (Math.abs(this.torso.angle) > Math.PI / 2.2) this.dead = true; // Fell over
    if (this.torso.position.y > window.innerHeight + 100) this.dead = true; // Fell off world
  }

  draw(ctx: CanvasRenderingContext2D) {
    const isDead = this.dead && !this.finished;
    const alpha = isDead ? 0.2 : 0.8;
    const leftColor = `rgba(59, 130, 246, ${alpha})`;
    const rightColor = `rgba(16, 185, 129, ${alpha})`;
    const torsoColor = this.finished ? `rgba(255, 215, 0, ${alpha})` : `rgba(244, 63, 94, ${alpha})`;
    const strokeColor = `rgba(255, 255, 255, ${isDead ? 0.3 : 0.9})`;

    const drawMuscle = (c: Matter.Constraint, color: string) => {
        if (!c.bodyA || !c.bodyB) return;
        const pA = Matter.Vector.add(c.bodyA.position, Matter.Vector.rotate(c.pointA, c.bodyA.angle));
        const pB = Matter.Vector.add(c.bodyB.position, Matter.Vector.rotate(c.pointB, c.bodyB.angle));
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.lineWidth = 1 + (c.stiffness * 10); 
        ctx.strokeStyle = color;
        ctx.lineCap = 'round';
        ctx.stroke();
    };

    if (!isDead) {
        // Leg Muscles
        drawMuscle(this.leftHipMuscle, `rgba(251, 191, 36, ${0.4 + this.leftHipMuscle.stiffness})`); 
        drawMuscle(this.rightHipMuscle, `rgba(251, 191, 36, ${0.4 + this.rightHipMuscle.stiffness})`);
        drawMuscle(this.leftKneeMuscle, `rgba(251, 191, 36, ${0.4 + this.leftKneeMuscle.stiffness})`);
        drawMuscle(this.rightKneeMuscle, `rgba(251, 191, 36, ${0.4 + this.rightKneeMuscle.stiffness})`);
        // Arm Muscles
        drawMuscle(this.leftShoulderMuscle, `rgba(251, 191, 36, ${0.4 + this.leftShoulderMuscle.stiffness})`);
        drawMuscle(this.rightShoulderMuscle, `rgba(251, 191, 36, ${0.4 + this.rightShoulderMuscle.stiffness})`);
        drawMuscle(this.leftElbowMuscle, `rgba(251, 191, 36, ${0.4 + this.leftElbowMuscle.stiffness})`);
        drawMuscle(this.rightElbowMuscle, `rgba(251, 191, 36, ${0.4 + this.rightElbowMuscle.stiffness})`);
    }

    const drawBody = (body: Matter.Body, fillStyle: string) => {
      ctx.beginPath();
      const v = body.vertices;
      ctx.moveTo(v[0].x, v[0].y);
      for (let j = 1; j < v.length; j++) ctx.lineTo(v[j].x, v[j].y);
      ctx.closePath();
      ctx.fillStyle = fillStyle;
      ctx.fill();
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2;
      ctx.stroke();
    };

    // Draw order: Left limbs -> Torso -> Right limbs (for depth)
    drawBody(this.leftLeg, leftColor);
    drawBody(this.leftShin, leftColor);
    drawBody(this.leftArm, leftColor);
    drawBody(this.leftForearm, leftColor);
    
    drawBody(this.torso, torsoColor);
    
    drawBody(this.rightLeg, rightColor);
    drawBody(this.rightShin, rightColor);
    drawBody(this.rightArm, rightColor);
    drawBody(this.rightForearm, rightColor);

    // Eye
    if (!isDead) {
      const eyeX = this.torso.position.x + Math.cos(this.torso.angle) * 10 - Math.sin(this.torso.angle) * -20;
      const eyeY = this.torso.position.y + Math.sin(this.torso.angle) * 10 + Math.cos(this.torso.angle) * -20;
      ctx.beginPath();
      ctx.arc(eyeX, eyeY, 6, 0, 2 * Math.PI);
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(eyeX + 3, eyeY, 2, 0, 2 * Math.PI);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
    }

    if (!isDead) {
        ctx.save();
        ctx.translate(this.torso.position.x, this.torso.position.y - 60);
        ctx.fillStyle = "white";
        ctx.font = "10px monospace";
        ctx.textAlign = "center";
        ctx.fillText(this.id, 0, 0);
        ctx.restore();
    }
  }
}

export class Simulator {
  engine: Matter.Engine;
  world: Matter.World;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  
  population: Creature[] = [];
  config: SimulationConfig;
  onUpdate: (stats: GenerationStats, brain: NeuralNetwork) => void;
  
  ground: Matter.Body;
  targetPos = { x: 5000, y: -200 }; // Virtual Target Position
  
  animationFrameId: number = 0;
  generation: number = 1;
  frameCounter: number = 0;
  lastStatsTime: number = 0;

  // Camera State
  cameraOffset: number = 0;
  isDragging: boolean = false;
  lastMouseX: number = 0;
  
  constructor(
    canvas: HTMLCanvasElement, 
    config: SimulationConfig,
    onUpdate: (stats: GenerationStats, brain: NeuralNetwork) => void
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.config = config;
    this.onUpdate = onUpdate;

    // Improved iteration counts for better physics stability
    this.engine = Matter.Engine.create({ positionIterations: 6, velocityIterations: 4 });
    this.world = this.engine.world;
    this.world.gravity.y = config.gravity;

    // Infinite Ground
    this.ground = Matter.Bodies.rectangle(0, window.innerHeight - 20, 200000, 40, { 
      isStatic: true, friction: 1, label: 'ground'
    });
    Matter.Composite.add(this.world, this.ground);

    this.initPopulation();

    // Attach Event Listeners for Camera
    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    this.canvas.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);
  }

  // --- Camera Input Handlers ---
  handleMouseDown = (e: MouseEvent) => {
    this.isDragging = true;
    this.lastMouseX = e.clientX;
    this.canvas.style.cursor = 'grabbing';
  };

  handleMouseMove = (e: MouseEvent) => {
    if (!this.isDragging) return;
    const delta = e.clientX - this.lastMouseX;
    this.cameraOffset += delta;
    this.lastMouseX = e.clientX;
  };

  handleMouseUp = () => {
    this.isDragging = false;
    this.canvas.style.cursor = 'default';
  };

  destroy() {
    this.stop();
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    this.canvas.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mouseup', this.handleMouseUp);
  }
  // -----------------------------

  resize(width: number, height: number) {
    this.canvas.width = width;
    this.canvas.height = height;
    Matter.Body.setPosition(this.ground, { x: this.ground.position.x, y: height - 20 });
  }

  initPopulation(oldPopulation?: Creature[]) {
    if (this.population.length > 0) {
      const bodies = this.population.flatMap(c => [...c.composite.bodies, ...c.composite.constraints]);
      Matter.Composite.remove(this.world, bodies);
    }

    this.population = [];
    const startX = 200;
    const startY = this.canvas.height - 200;

    if (!oldPopulation) {
      for (let i = 0; i < this.config.populationSize; i++) {
        const c = new Creature(startX, startY, this.config.airFriction);
        this.population.push(c);
        Matter.Composite.add(this.world, c.composite);
      }
    } else {
      // Genetic Algorithm
      const sortedPop = [...oldPopulation].sort((a, b) => b.fitness - a.fitness);
      
      // Elitism (Keep top 3 strictly without mutation)
      for (let i = 0; i < 3; i++) {
          if (i < sortedPop.length) {
              const elite = new Creature(startX, startY, this.config.airFriction, sortedPop[i].brain.clone());
              this.population.push(elite);
              Matter.Composite.add(this.world, elite.composite);
          }
      }

      // Fill rest
      const childrenNeeded = this.config.populationSize - this.population.length;
      
      const tournament = (pool: Creature[]) => {
          let best = pool[Math.floor(Math.random() * pool.length)];
          for(let i=0; i<3; i++) {
              const c = pool[Math.floor(Math.random() * pool.length)];
              if (c.fitness > best.fitness) best = c;
          }
          return best;
      };

      for (let i = 0; i < childrenNeeded; i++) {
        const parentA = tournament(sortedPop);
        const parentB = tournament(sortedPop);
        const childBrain = parentA.brain.clone();
        
        // Crossover
        for (let r=0; r<childBrain.weightsIH.length; r++) {
          for (let c=0; c<childBrain.weightsIH[r].length; c++) {
            if (Math.random() > 0.5) childBrain.weightsIH[r][c] = parentB.brain.weightsIH[r][c];
          }
        }
        childBrain.mutate(this.config.mutationRate);
        
        const child = new Creature(startX, startY, this.config.airFriction, childBrain);
        this.population.push(child);
        Matter.Composite.add(this.world, child.composite);
      }
    }
  }

  loadBrain(brain: NeuralNetwork) {
     if (this.population.length > 0) {
      const bodies = this.population.flatMap(c => [...c.composite.bodies, ...c.composite.constraints]);
      Matter.Composite.remove(this.world, bodies);
    }
    
    this.population = [];
    const startX = 200;
    const startY = this.canvas.height - 200;
    
    const king = new Creature(startX, startY, this.config.airFriction, brain.clone());
    this.population.push(king);
    Matter.Composite.add(this.world, king.composite);

    for (let i = 1; i < this.config.populationSize; i++) {
        const clone = brain.clone();
        clone.mutate(this.config.mutationRate);
        const c = new Creature(startX, startY, this.config.airFriction, clone);
        this.population.push(c);
        Matter.Composite.add(this.world, c.composite);
    }
    
    this.generation = 1;
    this.frameCounter = 0;
  }

  updateConfig(newConfig: SimulationConfig) {
    const oldAir = this.config.airFriction;
    this.config = newConfig;
    this.world.gravity.y = this.config.gravity;
    if (oldAir !== newConfig.airFriction) {
       for(const c of this.population) c.setFrictionAir(newConfig.airFriction);
    }
  }

  start() { this.loop(); }
  stop() { cancelAnimationFrame(this.animationFrameId); }

  loop = () => {
    const speed = Math.floor(this.config.simulationSpeed);
    const groundLevel = this.ground.position.y - 20; // Top of ground

    for (let i = 0; i < speed; i++) {
      Matter.Engine.update(this.engine, 1000 / 60);
      let allDead = true;
      let maxFit = -Infinity;
      
      for (const c of this.population) {
        if (!c.dead && !c.finished) {
          c.think(this.config, this.targetPos, groundLevel);
          c.update(this.targetPos);
          allDead = false;
        }
        if (c.fitness > maxFit) maxFit = c.fitness;
      }

      this.frameCounter++;
      if (allDead || this.frameCounter >= this.config.generationDuration) {
        this.endGeneration();
        break; 
      }
    }

    this.render();
    
    const now = Date.now();
    if (now - this.lastStatsTime > 100) {
      this.reportStats();
      this.lastStatsTime = now;
    }
    this.animationFrameId = requestAnimationFrame(this.loop);
  };

  render() {
    const { ctx, canvas } = this;
    const width = canvas.width;
    const height = canvas.height;

    // Determine Camera Target (Best Creature)
    let bestCreature = this.population[0];
    let maxX = -Infinity;
    for (const c of this.population) {
        if (!c.dead && c.torso.position.x > maxX) {
            maxX = c.torso.position.x;
            bestCreature = c;
        }
    }
    if (maxX === -Infinity) {
         for (const c of this.population) {
            if (c.torso.position.x > maxX) {
                maxX = c.torso.position.x;
                bestCreature = c;
            }
        }
    }

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    // Camera Logic: Follow Best + Manual Offset
    const followX = -bestCreature.torso.position.x + width / 3;
    const finalCamX = followX + this.cameraOffset;
    
    ctx.translate(finalCamX, 0);

    const buffer = 200;
    const minVisibleX = -finalCamX - buffer;
    const maxVisibleX = -finalCamX + width + buffer;

    // Ground Grid
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(minVisibleX, height - 40, maxVisibleX - minVisibleX + buffer, 40);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(minVisibleX, height - 40);
    ctx.lineTo(maxVisibleX, height - 40);
    ctx.stroke();

    const gridSize = 100;
    const startGrid = Math.floor(minVisibleX / gridSize) * gridSize;
    const endGrid = Math.ceil(maxVisibleX / gridSize) * gridSize;

    ctx.textAlign = "center";
    ctx.font = '10px monospace';
    
    for (let x = startGrid; x <= endGrid; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, height - 40);
        ctx.lineTo(x, height);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1;
        ctx.stroke();

        if (x % 500 === 0) {
           ctx.fillStyle = '#94a3b8';
           ctx.font = 'bold 12px monospace';
           ctx.fillText(`${x}m`, x, height - 15);
        } else {
           ctx.fillStyle = '#64748b';
           ctx.font = '10px monospace';
           ctx.fillText(`${x}`, x, height - 20);
        }
    }

    // DRAW TARGET (FINISH LINE)
    if (this.targetPos.x > minVisibleX && this.targetPos.x < maxVisibleX) {
        const tx = this.targetPos.x;
        // Checkered Flag Pole
        ctx.beginPath();
        ctx.moveTo(tx, height - 40);
        ctx.lineTo(tx, height - 240);
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#facc15'; // Yellow pole
        ctx.stroke();

        // Flag
        ctx.fillStyle = '#fff';
        ctx.fillRect(tx, height - 240, 60, 40);
        ctx.fillStyle = '#000';
        ctx.fillRect(tx, height - 240, 30, 20);
        ctx.fillRect(tx + 30, height - 220, 30, 20);
        
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText("GOAL", tx, height - 250);
    }

    // Draw Creatures
    for (const c of this.population) {
      if (c === bestCreature) continue;
      if (c.torso.position.x > minVisibleX && c.torso.position.x < maxVisibleX) {
        c.draw(ctx);
      }
    }
    
    // Draw Best on Top
    ctx.shadowBlur = 20;
    ctx.shadowColor = 'rgba(255, 255, 255, 0.2)';
    bestCreature.draw(ctx);
    ctx.shadowBlur = 0;
    
    // Target Line connector for best creature
    if (bestCreature.torso.position.x < this.targetPos.x) {
        ctx.beginPath();
        ctx.moveTo(bestCreature.torso.position.x, bestCreature.torso.position.y);
        ctx.lineTo(this.targetPos.x, height - 100);
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.1)';
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
    }

    ctx.restore();
  }

  endGeneration() {
    this.reportStats();
    this.generation++;
    this.frameCounter = 0;
    this.initPopulation(this.population);
  }

  reportStats() {
    let sumFit = 0;
    let maxFit = -Infinity;
    let maxDist = -Infinity; // Raw X coordinate max
    let active = 0;
    let bestBrain = this.population[0].brain;
    let muscleSum = 0;
    
    for (const c of this.population) {
      sumFit += c.fitness;
      
      // Check Max Distance (raw coordinate)
      if (c.torso.position.x > maxDist) {
        maxDist = c.torso.position.x;
      }

      if (c.fitness > maxFit) {
        maxFit = c.fitness;
        bestBrain = c.brain;
      }
      if (!c.dead) active++;
      muscleSum += (c.muscleUsageAccumulator / (c.lifespanFrames || 1));
    }

    const stats: GenerationStats = {
      generation: this.generation,
      bestFitness: maxFit > 0 ? maxFit : 0,
      avgFitness: sumFit / this.population.length,
      maxDistance: maxDist,
      aliveCount: active,
      bestCreatureId: 'best',
      muscleForce: muscleSum / this.population.length
    };

    this.onUpdate(stats, bestBrain);
  }
}