// Setup offline mode for firebase-functions-test
const test = require('firebase-functions-test')();
const admin = require('firebase-admin');

// Mock the admin SDK to avoid actually hitting the database
jest.mock('firebase-admin', () => {
  const mockUpdate = jest.fn();
  const mockSet = jest.fn();
  const mockDoc = jest.fn(() => ({
    update: mockUpdate,
    set: mockSet
  }));
  const mockCollection = jest.fn(() => ({
    doc: mockDoc
  }));
  const mockFirestore = jest.fn(() => ({
    collection: mockCollection,
    doc: mockDoc,
    batch: jest.fn(() => ({
      set: mockSet,
      update: mockUpdate,
      commit: jest.fn()
    }))
  }));

  return {
    initializeApp: jest.fn(),
    firestore: mockFirestore
  };
});

// Import our functions AFTER mocking admin
const myFunctions = require('../index');

describe('Cloud Functions Integration', () => {
    afterAll(() => {
        test.cleanup();
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should export adminRecalcScores function', () => {
        expect(typeof myFunctions.adminRecalcScores).toBe('function');
    });

    it('should export onPollUpdate function', () => {
        expect(typeof myFunctions.onPollUpdate).toBe('function');
    });

    // In a real emulator setup, we would wrap onPollUpdate using test.wrap
    // and pass it dummy DataSnapshot objects, then assert against the emulator database.
    // For now, this validates that the function compiles and imports successfully
    // without runtime syntax errors after our refactoring.
});
